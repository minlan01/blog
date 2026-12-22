"""匿名页面采集；旧 IP 统计单独保留，不与浏览器标识混算。"""
import logging
import re
from datetime import datetime, timedelta, timezone
from urllib.parse import urlsplit

from fastapi import APIRouter, Query, Request, Response
from pydantic import BaseModel, Field
from slowapi import Limiter
from sqlalchemy import func, select

from app.api.v1.deps import DBSession, SuperAdmin
from app.core.analytics import client_address, reserve, visitor
from app.models.page_view import PageView

router = APIRouter(prefix="/track", tags=["tracking"])
limiter = Limiter(key_func=client_address)
logger = logging.getLogger("blog")
BEIJING = timezone(timedelta(hours=8))
_PUBLIC = re.compile(r"/(?:posts(?:/[^/?#]+)?|category/[^/?#]+|about|link|archive|tags|message-board|search)?")

# 搜索引擎识别
_SEARCH_ENGINES = {
    "google": "Google",
    "bing": "Bing",
    "baidu": "百度",
    "sogou": "搜狗",
    "duckduckgo": "DuckDuckGo",
    "yandex": "Yandex",
}


class TrackPayload(BaseModel):
    path: str = Field(..., min_length=1, max_length=500)
    referrer: str = Field(default="", max_length=500)


def _parse_device(ua: str) -> str:
    ua_lower = ua.lower()
    if "tablet" in ua_lower or "ipad" in ua_lower:
        return "tablet"
    if "mobile" in ua_lower or "android" in ua_lower or "iphone" in ua_lower:
        return "mobile"
    return "desktop"


def _parse_browser(ua: str) -> str:
    ua_lower = ua.lower()
    if "edg" in ua_lower:
        return "edge"
    if "chrome" in ua_lower and "chromium" not in ua_lower:
        return "chrome"
    if "safari" in ua_lower and "chrome" not in ua_lower:
        return "safari"
    if "firefox" in ua_lower:
        return "firefox"
    return "other"


def _parse_referrer(referrer: str) -> str:
    if not referrer:
        return "直接访问"
    try:
        url = urlsplit(referrer)
        host = url.hostname if url.scheme in ("http", "https") else None
    except ValueError:
        host = None
    if not host:
        return "其他"
    for name, label in _SEARCH_ENGINES.items():
        if name in host.split("."):
            return label
    return host[:100]


@router.post("", status_code=204)
@limiter.limit("30/minute")
def track(request: Request, response: Response, body: TrackPayload, db: DBSession):
    path = body.path.rstrip("/") or "/"
    reason = "nonpublic"
    if _PUBLIC.fullmatch(path) and not body.path.startswith("//"):
        ident, reason = visitor(request, db)
        if ident:
            if reserve(db, ident, "page:" + path, timedelta(seconds=10)):
                ua = request.headers.get("user-agent", "")
                db.add(PageView(path=path, visitor_hash=ident, device=_parse_device(ua),
                                browser=_parse_browser(ua), referrer_source=_parse_referrer(body.referrer)))
                db.commit()
                reason = "stored"
            else:
                reason = "duplicate"
    logger.info("analytics page=%s", reason)
    return Response(status_code=204)


def _local(ts: datetime) -> datetime:
    return ts.replace(tzinfo=timezone.utc).astimezone(BEIJING)


@router.get("/stats")
def get_track_stats(admin: SuperAdmin, db: DBSession, days: int = Query(30, ge=1, le=90)):
    now = datetime.now(BEIJING)
    first_day = now.date() - timedelta(days=days - 1)
    since = datetime.combine(first_day, datetime.min.time(), BEIJING).astimezone(timezone.utc).replace(tzinfo=None)
    until = now.astimezone(timezone.utc).replace(tzinfo=None)
    in_range = (PageView.created_at >= since, PageView.created_at <= until)
    current = (*in_range, PageView.visitor_hash.is_not(None))
    legacy = db.scalar(select(func.count(PageView.id)).where(*in_range, PageView.visitor_hash.is_(None)))
    first, last = db.execute(select(func.min(PageView.created_at), func.max(PageView.created_at)).where(
        PageView.visitor_hash.is_not(None), PageView.created_at <= until)).one()
    total, unique = db.execute(select(func.count(PageView.id), func.count(func.distinct(PageView.visitor_hash))).where(*current)).one()
    if db.get_bind().dialect.name == "sqlite":
        day = func.date(PageView.created_at, "+8 hours")
    else:
        day = func.date(func.convert_tz(PageView.created_at, "+00:00", "+08:00"))
    grouped = {str(d): n for d, n in db.execute(select(day, func.count()).where(*current).group_by(day))}
    dates = [first_day + timedelta(days=i) for i in range(days)]
    start = _local(first).date() if first else None
    trend = [{"date": str(d), "count": grouped.get(str(d), 0) if start and d >= start else None} for d in dates]

    def counts(column, label, limit=None):
        stmt = select(column, func.count()).where(*current).group_by(column).order_by(func.count().desc(), column)
        if limit:
            stmt = stmt.limit(limit)
        return [{label: value, "count": n, "pct": round(n / total * 100) if total else 0}
                for value, n in db.execute(stmt)]

    return {
        "total_views": total, "unique_visitors": unique if first else None,
        "first_seen": _local(first).isoformat() if first else None,
        "last_seen": _local(last).isoformat() if last else None,
        "legacy_views": legacy, "timezone": "Asia/Shanghai", "trend": trend,
        "devices": counts(PageView.device, "name"), "browsers": counts(PageView.browser, "name"),
        "referrers": counts(PageView.referrer_source, "source", 10),
        "top_pages": counts(PageView.path, "path", 10),
    }
