from datetime import datetime, timedelta, timezone

from app.models.post import Post
from app.models.category import Category


def test_list_posts(client):
    resp = client.get("/api/v1/posts")
    assert resp.status_code == 200


def test_adjacent_posts_follow_publish_time_and_exclude_drafts(client, db_session):
    published_at = datetime(2026, 1, 1, tzinfo=timezone.utc)
    # Deliberately insert out of order so IDs cannot stand in for publish time.
    entries = [
        ("latest", "Latest", 8, "published"),
        ("draft-before", "Draft Before", 3, "draft"),
        ("previous", "Previous", 2, "published"),
        ("current", "Current", 4, "published"),
        ("oldest", "Oldest", 0, "published"),
        ("draft-after", "Draft After", 5, "draft"),
        ("next", "Next", 6, "published"),
    ]
    db_session.add_all([
        Post(
            slug=slug,
            title=title,
            summary="Summary",
            content_markdown="Content",
            published_at=published_at + timedelta(days=days),
            status=status,
        )
        for slug, title, days, status in entries
    ])
    db_session.commit()

    response = client.get("/api/v1/posts/current/adjacent")
    assert response.status_code == 200
    assert response.json() == {
        "prev": {"slug": "previous", "title": "Previous"},
        "next": {"slug": "next", "title": "Next"},
    }

    oldest = client.get("/api/v1/posts/oldest/adjacent")
    assert oldest.status_code == 200
    assert oldest.json() == {
        "prev": None,
        "next": {"slug": "previous", "title": "Previous"},
    }
    latest = client.get("/api/v1/posts/latest/adjacent")
    assert latest.status_code == 200
    assert latest.json() == {
        "prev": {"slug": "next", "title": "Next"},
        "next": None,
    }
    assert client.get("/api/v1/posts/draft-before/adjacent").status_code == 404
    assert client.get("/api/v1/posts/missing/adjacent").status_code == 404


def test_create_post(client, admin_headers, db_session):
    db = db_session
    cat = Category(name="TestCat", slug="testcat")
    db.add(cat)
    db.commit()

    resp = client.post("/api/v1/admin/posts", headers=admin_headers, json={
        "title": "Test Post",
        "slug": "test-post",
        "summary": "A test post",
        "content_markdown": "# Hello",
        "is_featured": True,
        "category_id": cat.id,
    })
    assert resp.status_code == 201
    data = resp.json()
    assert data["title"] == "Test Post"
    assert data["slug"] == "test-post"


def test_get_post_increments_view(client, db_session):
    db = db_session
    post = Post(
        title="Existing Post",
        slug="existing-post",
        summary="Summary",
        content_markdown="Content",
        view_count=0,
    )
    db.add(post)
    db.commit()

    resp = client.get("/api/v1/posts/existing-post", headers={"X-Blog-Visitor": "a" * 32})
    assert resp.status_code == 200
    assert resp.json()["title"] == "Existing Post"
    assert resp.json()["view_count"] == 1


def test_delete_post(client, admin_headers, db_session):
    db = db_session
    post = Post(
        title="To Delete",
        slug="to-delete",
        summary="Summary",
        content_markdown="Content",
    )
    db.add(post)
    db.commit()
    post_id = post.id

    resp = client.delete(f"/api/v1/admin/posts/{post_id}", headers=admin_headers)
    assert resp.status_code == 204


def test_create_post_unauthorized(client):
    resp = client.post("/api/v1/admin/posts", json={
        "title": "No auth",
        "slug": "no-auth",
        "summary": "test",
        "content_markdown": "test",
    })
    assert resp.status_code in (401, 403)
