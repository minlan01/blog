"""First-party anonymous analytics. No visitor address is stored in the metrics tables."""
import hashlib
import logging
import re
import socket
from functools import lru_cache
from ipaddress import ip_address
from time import monotonic
from datetime import datetime, timedelta, timezone

from fastapi import Request
from sqlalchemy import delete, select, update
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.request_log import _extract_user_id
from app.models.page_view import MetricWindow
from app.models.user import User

logger = logging.getLogger("blog")
_BOT = re.compile(r"bot|spider|crawler|headless|lighthouse|playwright|puppeteer|phantomjs|selenium|curl/|wget/|python-requests|uptimerobot|httpx/", re.I)


@lru_cache(maxsize=4)
def _proxies(bucket: int) -> tuple[str, str] | None:
    # Compose starts Caddy after Nginx; resolve service names on demand.
    try:
        return socket.gethostbyname("blog-frontend"), socket.gethostbyname("blog-caddy")
    except OSError:
        return None


def client_address(request: Request) -> str:
    peer = request.client.host if request.client else "unknown"
    chain = request.headers.get("x-forwarded-for", "").rsplit(",", 2)
    if len(chain) < 2:
        return peer
    proxies = _proxies(int(monotonic() // 15))
    if not proxies or (peer, chain[-1].strip()) != proxies:
        return peer
    try:
        return str(ip_address(chain[-2].strip()))
    except ValueError:
        return peer


def visitor(request: Request, db: Session) -> tuple[str | None, str]:
    ua = request.headers.get("user-agent", "")
    if not ua or _BOT.search(ua) or request.headers.get("x-blog-preview") == "1":
        return None, "automation"
    if request.headers.get("authorization"):
        uid = _extract_user_id(request)
        if uid is None or db.scalar(select(User.role).where(User.id == uid)) != "user":
            return None, "internal"
    raw = request.headers.get("x-blog-visitor", "")
    if not re.fullmatch("[0-9a-f]{32}", raw):
        return None, "unidentified"
    return hashlib.sha256(("blog:v2:" + raw).encode()).hexdigest()[:32], "eligible"


def reserve(db: Session, visitor_hash: str, target: str, ttl: timedelta) -> bool:
    """Claim the interval inside the same transaction as the metric, across workers."""
    key = hashlib.sha256(f"{visitor_hash}:{target}".encode()).hexdigest()
    now = datetime.now(timezone.utc).replace(tzinfo=None)
    changed = db.execute(update(MetricWindow).where(
        MetricWindow.key == key, MetricWindow.expires_at <= now,
    ).values(expires_at=now + ttl))
    # Periodic bounded work: expired keys are not needed after their window.
    if key.startswith("0"):
        db.execute(delete(MetricWindow).where(MetricWindow.expires_at <= now))
    if changed.rowcount:
        return True
    if db.get(MetricWindow, key) is not None:
        return False
    try:
        db.add(MetricWindow(key=key, expires_at=now + ttl))
        db.flush()
    except IntegrityError:
        db.rollback()
        if db.get(MetricWindow, key) is None:
            raise
        return False
    return True
