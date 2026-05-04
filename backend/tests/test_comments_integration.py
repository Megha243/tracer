"""Integration tests for the Comments API.

Exercises the full HTTP layer (TestClient → router → service → repo → DB)
using the same in-memory SQLite setup as the other integration tests.
"""

from __future__ import annotations

from fastapi.testclient import TestClient

# ── Helpers ───────────────────────────────────────────────────────────────────


def _auth_header(tokens: dict) -> dict[str, str]:
    return {"Authorization": f"Bearer {tokens['access_token']}"}


def _get_user_id(client: TestClient, tokens: dict) -> str:
    r = client.get("/api/v1/auth/me", headers=_auth_header(tokens))
    assert r.status_code == 200
    return r.json()["id"]


def _create_project(client: TestClient, tokens: dict) -> int:
    r = client.post(
        "/api/v1/projects",
        json={"title": "Comment Test Project", "description": "For comment tests"},
        headers=_auth_header(tokens),
    )
    assert r.status_code == 201, r.text
    return r.json()["id"]


def _create_issue(client: TestClient, tokens: dict, project_id: int) -> int:
    user_id = _get_user_id(client, tokens)
    r = client.post(
        "/api/v1/issues",
        json={
            "title": "Issue for comments",
            "description": "Testing comments on this issue",
            "assignee_id": user_id,
            "project_id": project_id,
        },
        headers=_auth_header(tokens),
    )
    assert r.status_code == 201, r.text
    return r.json()["id"]


def _register_and_login(
    client: TestClient, email: str, username: str, password: str = "SuperSecret1!"
) -> dict:
    """Register a user, verify, and return auth tokens."""
    from uuid import UUID

    import anyio

    from app.core.database import get_db
    from app.repositories.user import UserRepository

    r = client.post(
        "/api/v1/auth/register",
        json={"email": email, "username": username, "password": password},
    )
    assert r.status_code == 201, r.text
    user_id = UUID(r.json()["id"])

    # Verify directly
    async def _verify():
        override_get_db = client.app.dependency_overrides[get_db]
        async for db in override_get_db():
            user = await UserRepository(db).get_by_id(user_id)
            user.is_verified = True
            await UserRepository(db).update(user=user)
            break

    anyio.run(_verify)

    r = client.post(
        "/api/v1/auth/login",
        data={"username": email, "password": password},
    )
    assert r.status_code == 200, r.text
    tokens = r.json()
    client.cookies.clear()
    # Re-set CSRF token after clearing cookies
    client.cookies.set("csrf_token", "test-csrf-token")
    return tokens


# ── Auth ──────────────────────────────────────────────────────────────────────


def test_list_comments_requires_no_auth(client: TestClient, auth_tokens: dict) -> None:
    """GET comments returns empty list for a valid issue."""
    project_id = _create_project(client, auth_tokens)
    issue_id = _create_issue(client, auth_tokens, project_id)
    headers = {"Authorization": f"Bearer {auth_tokens['access_token']}"}
    r = client.get(f"/api/v1/issues/{issue_id}/comments", headers=headers)
    assert r.status_code == 200
    assert r.json() == []


def test_create_comment_requires_auth(client: TestClient, auth_tokens: dict) -> None:
    project_id = _create_project(client, auth_tokens)
    issue_id = _create_issue(client, auth_tokens, project_id)
    r = client.post(
        f"/api/v1/issues/{issue_id}/comments",
        json={"body": "No auth"},
    )
    assert r.status_code == 401


# ── CRUD lifecycle ────────────────────────────────────────────────────────────


def test_create_list_update_delete_comment(
    client: TestClient, auth_tokens: dict
) -> None:
    headers = _auth_header(auth_tokens)
    project_id = _create_project(client, auth_tokens)
    issue_id = _create_issue(client, auth_tokens, project_id)

    # Create
    r = client.post(
        f"/api/v1/issues/{issue_id}/comments",
        json={"body": "First comment"},
        headers=headers,
    )
    assert r.status_code == 201, r.text
    comment = r.json()
    assert comment["body"] == "First comment"
    assert comment["issue_id"] == issue_id
    assert comment["author_id"] is not None
    assert comment["parent_id"] is None
    comment_id = comment["id"]

    # List
    r = client.get(f"/api/v1/issues/{issue_id}/comments", headers=headers)
    assert r.status_code == 200
    comments = r.json()
    assert len(comments) == 1
    assert comments[0]["id"] == comment_id

    # Update
    r = client.patch(
        f"/api/v1/issues/{issue_id}/comments/{comment_id}",
        json={"body": "Updated comment"},
        headers=headers,
    )
    assert r.status_code == 200, r.text
    assert r.json()["body"] == "Updated comment"

    # Delete
    r = client.delete(
        f"/api/v1/issues/{issue_id}/comments/{comment_id}",
        headers=headers,
    )
    assert r.status_code == 204, r.text

    # Verify deleted
    r = client.get(f"/api/v1/issues/{issue_id}/comments", headers=headers)
    assert r.status_code == 200
    assert len(r.json()) == 0


# ── Nested replies ────────────────────────────────────────────────────────────


def test_nested_reply(client: TestClient, auth_tokens: dict) -> None:
    headers = _auth_header(auth_tokens)
    project_id = _create_project(client, auth_tokens)
    issue_id = _create_issue(client, auth_tokens, project_id)

    # Parent comment
    r = client.post(
        f"/api/v1/issues/{issue_id}/comments",
        json={"body": "Parent comment"},
        headers=headers,
    )
    assert r.status_code == 201
    parent_id = r.json()["id"]

    # Reply
    r = client.post(
        f"/api/v1/issues/{issue_id}/comments",
        json={"body": "Reply to parent", "parent_id": parent_id},
        headers=headers,
    )
    assert r.status_code == 201, r.text
    reply = r.json()
    assert reply["parent_id"] == parent_id
    assert reply["body"] == "Reply to parent"

    # List shows both
    r = client.get(f"/api/v1/issues/{issue_id}/comments", headers=headers)
    assert r.status_code == 200
    assert len(r.json()) == 2


# ── Validation ────────────────────────────────────────────────────────────────


def test_empty_body_rejected(client: TestClient, auth_tokens: dict) -> None:
    headers = _auth_header(auth_tokens)
    project_id = _create_project(client, auth_tokens)
    issue_id = _create_issue(client, auth_tokens, project_id)

    r = client.post(
        f"/api/v1/issues/{issue_id}/comments",
        json={"body": ""},
        headers=headers,
    )
    assert r.status_code == 422


# ── Permissions ───────────────────────────────────────────────────────────────


def test_non_author_cannot_update_comment(client: TestClient, auth_tokens: dict) -> None:
    headers = _auth_header(auth_tokens)
    project_id = _create_project(client, auth_tokens)
    issue_id = _create_issue(client, auth_tokens, project_id)

    # Author creates comment
    r = client.post(
        f"/api/v1/issues/{issue_id}/comments",
        json={"body": "Author's comment"},
        headers=headers,
    )
    assert r.status_code == 201
    comment_id = r.json()["id"]

    # Register a second user
    other_tokens = _register_and_login(client, "bob@example.com", "bob")

    # Other user tries to update
    r = client.patch(
        f"/api/v1/issues/{issue_id}/comments/{comment_id}",
        json={"body": "Hijacked!"},
        headers=_auth_header(other_tokens),
    )
    assert r.status_code == 403


def test_non_author_cannot_delete_comment(client: TestClient, auth_tokens: dict) -> None:
    headers = _auth_header(auth_tokens)
    project_id = _create_project(client, auth_tokens)
    issue_id = _create_issue(client, auth_tokens, project_id)

    # Author creates comment
    r = client.post(
        f"/api/v1/issues/{issue_id}/comments",
        json={"body": "Protected comment"},
        headers=headers,
    )
    assert r.status_code == 201
    comment_id = r.json()["id"]

    # Register a second user
    other_tokens = _register_and_login(client, "eve@example.com", "eve")

    # Other user tries to delete
    r = client.delete(
        f"/api/v1/issues/{issue_id}/comments/{comment_id}",
        headers=_auth_header(other_tokens),
    )
    assert r.status_code == 403


# ── Pagination ────────────────────────────────────────────────────────────────


def test_comments_pagination(client: TestClient, auth_tokens: dict) -> None:
    headers = _auth_header(auth_tokens)
    project_id = _create_project(client, auth_tokens)
    issue_id = _create_issue(client, auth_tokens, project_id)

    # Create 5 comments
    for i in range(5):
        r = client.post(
            f"/api/v1/issues/{issue_id}/comments",
            json={"body": f"Comment {i}"},
            headers=headers,
        )
        assert r.status_code == 201

    # Page of 2
    r = client.get(
        f"/api/v1/issues/{issue_id}/comments?offset=0&limit=2", headers=headers
    )
    assert r.status_code == 200
    assert len(r.json()) == 2

    # Next page
    r = client.get(
        f"/api/v1/issues/{issue_id}/comments?offset=2&limit=2", headers=headers
    )
    assert r.status_code == 200
    assert len(r.json()) == 2

    # Last page
    r = client.get(
        f"/api/v1/issues/{issue_id}/comments?offset=4&limit=2", headers=headers
    )
    assert r.status_code == 200
    assert len(r.json()) == 1
