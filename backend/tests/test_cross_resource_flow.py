"""Cross-resource integration flow test.

Validates the full chain works together:
register → create project → create issue → add comment → filter issues.

This is the backend equivalent of the E2E smoke acceptance criteria.
"""

from __future__ import annotations

from uuid import UUID

import anyio
from fastapi.testclient import TestClient

from app.core.database import get_db
from app.repositories.user import UserRepository


def _register_verify_login(
    client: TestClient,
    email: str = "flow@example.com",
    username: str = "flowuser",
    password: str = "SuperSecret1!",
) -> tuple[dict, str]:
    """Register, verify, login. Returns (tokens, user_id)."""
    r = client.post(
        "/api/v1/auth/register",
        json={"email": email, "username": username, "password": password},
    )
    assert r.status_code == 201, r.text
    user_id = r.json()["id"]

    # Verify directly via DB
    async def _verify():
        override_get_db = client.app.dependency_overrides[get_db]
        async for db in override_get_db():
            user = await UserRepository(db).get_by_id(UUID(user_id))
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
    return tokens, user_id


def _h(tokens: dict) -> dict[str, str]:
    return {"Authorization": f"Bearer {tokens['access_token']}"}


def test_full_flow_register_project_issue_comment_filter(client: TestClient) -> None:
    """
    End-to-end flow through the entire API surface:
    1. Register + login
    2. Create project
    3. Create issues (different status/priority)
    4. Add comments (top-level + nested reply)
    5. Filter issues by status
    6. Search issues by title
    7. Verify issue detail includes comments
    """

    # ── 1. Register & Login ───────────────────────────────────────────────
    tokens, user_id = _register_verify_login(client)
    headers = _h(tokens)

    # Confirm identity
    r = client.get("/api/v1/auth/me", headers=headers)
    assert r.status_code == 200
    me = r.json()
    assert me["email"] == "flow@example.com"
    assert me["username"] == "flowuser"

    # ── 2. Create Project ─────────────────────────────────────────────────
    r = client.post(
        "/api/v1/projects",
        json={"title": "Flow Project", "description": "End-to-end test"},
        headers=headers,
    )
    assert r.status_code == 201, r.text
    project = r.json()
    project_id = project["id"]
    assert project["title"] == "Flow Project"
    assert len(project["members"]) == 1  # creator auto-added

    # ── 3. Create Issues ──────────────────────────────────────────────────
    issue_a_payload = {
        "title": "Login button broken",
        "description": "Button does nothing on click",
        "status": "open",
        "priority": "high",
        "assignee_id": user_id,
        "project_id": project_id,
    }
    r = client.post("/api/v1/issues", json=issue_a_payload, headers=headers)
    assert r.status_code == 201, r.text
    issue_a = r.json()
    issue_a_id = issue_a["id"]

    issue_b_payload = {
        "title": "Update docs",
        "description": "README needs deploy steps",
        "status": "closed",
        "priority": "low",
        "assignee_id": user_id,
        "project_id": project_id,
    }
    r = client.post("/api/v1/issues", json=issue_b_payload, headers=headers)
    assert r.status_code == 201, r.text
    issue_b = r.json()
    issue_b_id = issue_b["id"]

    # ── 4. Add Comments ───────────────────────────────────────────────────
    # Top-level comment on issue A
    r = client.post(
        f"/api/v1/issues/{issue_a_id}/comments",
        json={"body": "I can reproduce this on Safari"},
        headers=headers,
    )
    assert r.status_code == 201, r.text
    comment_1 = r.json()
    assert comment_1["issue_id"] == issue_a_id
    assert comment_1["parent_id"] is None

    # Nested reply
    r = client.post(
        f"/api/v1/issues/{issue_a_id}/comments",
        json={"body": "Same on Firefox too", "parent_id": comment_1["id"]},
        headers=headers,
    )
    assert r.status_code == 201, r.text
    comment_2 = r.json()
    assert comment_2["parent_id"] == comment_1["id"]

    # Comment on issue B
    r = client.post(
        f"/api/v1/issues/{issue_b_id}/comments",
        json={"body": "Added deploy steps in latest commit"},
        headers=headers,
    )
    assert r.status_code == 201, r.text

    # ── 5. Filter Issues by Status ────────────────────────────────────────
    r = client.get("/api/v1/issues?status=open", headers=headers)
    assert r.status_code == 200
    open_issues = r.json()["items"]
    open_ids = {i["id"] for i in open_issues}
    assert issue_a_id in open_ids
    assert issue_b_id not in open_ids

    r = client.get("/api/v1/issues?status=closed", headers=headers)
    assert r.status_code == 200
    closed_ids = {i["id"] for i in r.json()["items"]}
    assert issue_b_id in closed_ids
    assert issue_a_id not in closed_ids

    # Filter by priority
    r = client.get("/api/v1/issues?priority=high", headers=headers)
    assert r.status_code == 200
    high_ids = {i["id"] for i in r.json()["items"]}
    assert issue_a_id in high_ids

    # ── 6. Search Issues by Title ─────────────────────────────────────────
    r = client.get("/api/v1/issues?q=Login", headers=headers)
    assert r.status_code == 200
    search_results = r.json()["items"]
    assert any(i["id"] == issue_a_id for i in search_results)
    assert not any(i["id"] == issue_b_id for i in search_results)

    r = client.get("/api/v1/issues?q=docs", headers=headers)
    assert r.status_code == 200
    search_results = r.json()["items"]
    assert any(i["id"] == issue_b_id for i in search_results)

    # ── 7. Verify Issue Detail with Comments ──────────────────────────────
    r = client.get(f"/api/v1/issues/{issue_a_id}", headers=headers)
    assert r.status_code == 200
    detail = r.json()
    assert detail["title"] == "Login button broken"
    assert detail["project_id"] == project_id

    # Verify comments on issue A
    r = client.get(f"/api/v1/issues/{issue_a_id}/comments", headers=headers)
    assert r.status_code == 200
    comments = r.json()
    assert len(comments) == 2
    bodies = {c["body"] for c in comments}
    assert "I can reproduce this on Safari" in bodies
    assert "Same on Firefox too" in bodies

    # ── 8. Project shows correct issue count ──────────────────────────────
    r = client.get(f"/api/v1/projects/{project_id}", headers=headers)
    assert r.status_code == 200
    proj = r.json()
    assert proj["issue_count"] == 2


def test_multi_user_flow(client: TestClient) -> None:
    """
    Two users collaborate:
    1. Alice creates project + issue
    2. Bob registers and is added to the project
    3. Bob comments on Alice's issue
    4. Alice can see Bob's comment
    """

    # Alice
    alice_tokens, alice_id = _register_verify_login(
        client, "alice_flow@example.com", "alice_flow"
    )
    alice_h = _h(alice_tokens)

    # Create project
    r = client.post(
        "/api/v1/projects",
        json={"title": "Collab Project", "description": "Multi-user test"},
        headers=alice_h,
    )
    assert r.status_code == 201, r.text
    project_id = r.json()["id"]

    # Create issue
    r = client.post(
        "/api/v1/issues",
        json={
            "title": "Collab issue",
            "description": "Needs teamwork",
            "assignee_id": alice_id,
            "project_id": project_id,
        },
        headers=alice_h,
    )
    assert r.status_code == 201, r.text
    issue_id = r.json()["id"]

    # Bob
    bob_tokens, bob_id = _register_verify_login(
        client, "bob_flow@example.com", "bob_flow"
    )
    bob_h = _h(bob_tokens)

    # Alice adds Bob to project
    r = client.post(
        f"/api/v1/projects/{project_id}/members",
        json={"email": "bob_flow@example.com"},
        headers=alice_h,
    )
    assert r.status_code == 204, r.text

    # Bob comments on Alice's issue
    r = client.post(
        f"/api/v1/issues/{issue_id}/comments",
        json={"body": "I'll take a look at this"},
        headers=bob_h,
    )
    assert r.status_code == 201, r.text
    bob_comment = r.json()
    assert bob_comment["author_id"] == bob_id

    # Alice sees Bob's comment
    r = client.get(f"/api/v1/issues/{issue_id}/comments", headers=alice_h)
    assert r.status_code == 200
    comments = r.json()
    assert len(comments) == 1
    assert comments[0]["body"] == "I'll take a look at this"
    assert comments[0]["author_id"] == bob_id
