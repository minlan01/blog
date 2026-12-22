from datetime import datetime, timedelta, timezone

import pytest
from starlette.requests import Request
from sqlalchemy import select

from app.api.v1.endpoints import track as metrics
from app.core import analytics
from app.models.page_view import MetricWindow, PageView
from app.models.post import Post


@pytest.fixture(autouse=True)
def independent_quota(monkeypatch):
    monkeypatch.setattr(metrics.limiter, "enabled", False)


def headers(browser="a"):
    return {"X-Blog-Visitor": browser * 32, "User-Agent": "Mozilla/5.0 Chrome/118"}


def test_same_network_visitors_and_durable_dedup(client, db_session, admin_headers):
    for browser, path in [("a", "/"), ("a", "/"), ("b", "/"), ("b", "/tags")]:
        assert client.post("/api/v1/track", json={"path": path}, headers=headers(browser)).status_code == 204
    rows = db_session.scalars(select(PageView)).all()
    assert len(rows) == 3
    assert len({row.visitor_hash for row in rows}) == 2
    assert all(not row.ip_hash and row.visitor_hash not in ("a" * 32, "b" * 32) for row in rows)
    stats = client.get("/api/v1/track/stats?days=7", headers=admin_headers).json()
    assert (stats["total_views"], stats["unique_visitors"]) == (3, 2)
    assert sum(d["count"] or 0 for d in stats["trend"]) == 3
    db_session.query(MetricWindow).update({"expires_at": datetime.now(timezone.utc) - timedelta(seconds=1)})
    db_session.commit()
    assert client.post("/api/v1/track", json={"path": "/"}, headers=headers()).status_code == 204
    assert db_session.query(PageView).count() == 4


def test_ignored_traffic_and_article_window(client, db_session, admin_headers):
    db_session.add(Post(title="Article", slug="article", summary="Summary", content_markdown="body", status="published"))
    db_session.commit()
    url = "/api/v1/posts/article"
    for h in [{}, {**headers(), **admin_headers}, {**headers(), "X-Blog-Preview": "1"},
              {**headers(), "User-Agent": "HeadlessChrome/130"}, {**headers(), "User-Agent": "ExampleBot"}]:
        assert client.post("/api/v1/track", json={"path": "/"}, headers=h).status_code == 204
        assert client.get(url, headers=h).json()["view_count"] == 0
    for path in ("/stats", "/admin", "/create-post", "/edit-post/1", "/ai-chat", "/login", "/profile"):
        assert client.post("/api/v1/track", json={"path": path}, headers=headers()).status_code == 204
    assert db_session.query(PageView).count() == 0
    assert [client.get(url, headers=headers(b)).json()["view_count"] for b in "aab"] == [1, 1, 2]
    db_session.query(MetricWindow).update({"expires_at": datetime.now(timezone.utc) - timedelta(seconds=1)})
    db_session.commit()
    assert client.get(url, headers=headers()).json()["view_count"] == 3


def test_beijing_day_and_legacy_boundary(client, admin_headers, db_session, monkeypatch):
    class Frozen(datetime):
        @classmethod
        def now(cls, tz=None):
            return cls(2026, 12, 17, 4, tzinfo=timezone.utc).astimezone(tz)
    monkeypatch.setattr(metrics, "datetime", Frozen)
    db_session.add(PageView(path="/", ip_hash="12345678", created_at=datetime(2026, 12, 16, 10)))
    db_session.commit()
    base = "/api/v1/track/stats?days="
    legacy = client.get(base + "7", headers=admin_headers).json()
    assert legacy["legacy_views"] == 1 and legacy["unique_visitors"] is None
    assert all(d["count"] is None for d in legacy["trend"])
    for stamp in (datetime(2026,12,10,15,59), datetime(2026,12,10,16), datetime(2026,12,16,15,59), datetime(2026,12,16,16)):
        db_session.add(PageView(path="/tags", visitor_hash="a" * 32, created_at=stamp))
    db_session.commit()
    for days, total in ((7, 3), (30, 4), (90, 4)):
        data = client.get(base + str(days), headers=admin_headers).json()
        assert len(data["trend"]) == days
        assert data["trend"][-1] == {"date": "2026-12-17", "count": 1}
        assert data["trend"][-2]["count"] == 1
        assert data["total_views"] == total and data["unique_visitors"] == 1
        assert data["legacy_views"] == 1 and data["top_pages"][0]["count"] == total
        assert sum(row["count"] or 0 for row in data["trend"]) == total


def test_client_address_requires_both_proxies(monkeypatch):
    monkeypatch.setattr(analytics, "_proxies", lambda _: ("10.0.0.2", "10.0.0.3"))
    def address(peer, gateway):
        data = f"192.0.2.1, {gateway}".encode()
        return analytics.client_address(Request({"type": "http", "client": (peer, 80),
            "headers": [(b"x-forwarded-for", data)]}))
    assert address("10.0.0.2", "10.0.0.3") == "192.0.2.1"
    assert address("10.0.0.2", "10.0.0.9") == "10.0.0.2"
    assert address("10.0.0.8", "10.0.0.3") == "10.0.0.8"


def test_invalid_payload_logs_only_reason(client, caplog):
    response = client.post("/api/v1/track", json={"path": "private-test-value" * 60})
    assert response.status_code == 422
    assert "field=path" in caplog.text
    assert "private-test-value" not in caplog.text + response.text
