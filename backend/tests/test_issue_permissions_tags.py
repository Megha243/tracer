"""Tests for issue permission enforcement and tag operations."""

from __future__ import annotations

import anyio
from fastapi.testclient import TestClient

from app.core.database import get_db
from app.repositories.user import UserRepository


def _auth_header(tokens: dict) -> dict[str, str]:
    return {"Authorization": f"Bearer {tokens['access_token']}"}


def _register_and_login(client: TestClient, email: str, username: str, password: str) -> dict:
    """Register, verify, and login a user. Returns token dict."""
    client.post("/api/v1/auth/register", json={
        "email": email, "username": username, "password": password,
    })

    async def _verify():
        override_get_db = client.app.dependency_overrides[get_db]
        async for db in override_get_db():
            user = await UserRepository(db).get_by_username(username)
            if user:
                user.is_verified = True
                await UserRepository(db).update(user=user)
            break

    anyio.run(_verify)

    r = client.post("/api/v1/auth/login", data={"username": email, "password": password})
    assert r.status_code == 200, r.text
    return r.json()


class TestIssuePermissions:
    """Tests that non-authorized users cannot update/delete issues."""

    def test_non_member_cannot_update_issue(self, client: TestClient, auth_tokens: dict) -> None:
        headers = _auth_header(auth_tokens)
        # Alice creates a project and issue
        r = client.post("/api/v1/projects", json={"title": "Private Project"}, headers=headers)
        pid = r.json()["id"]
        r = client.post("/api/v1/issues", json={
            "title": "Secret issue", "description": "Private", "status": "open",
            "priority": "medium", "project_id": pid,
        }, headers=headers)
        issue_id = r.json()["id"]

        # Bob registers but is NOT a member
        bob_tokens = _register_and_login(client, "bob@example.com", "bob", "BobSecure1!")
        bob_headers = _auth_header(bob_tokens)

        # Bob tries to update
        r = client.patch(
            f"/api/v1/issues/{issue_id}",
            json={"title": "Hacked"}, headers=bob_headers,
        )
        assert r.status_code == 403

    def test_non_member_cannot_delete_issue(self, client: TestClient, auth_tokens: dict) -> None:
        headers = _auth_header(auth_tokens)
        r = client.post("/api/v1/projects", json={"title": "My Proj"}, headers=headers)
        pid = r.json()["id"]
        r = client.post("/api/v1/issues", json={
            "title": "Important", "description": "Desc", "status": "open",
            "priority": "high", "project_id": pid,
        }, headers=headers)
        issue_id = r.json()["id"]

        bob_tokens = _register_and_login(client, "bob2@example.com", "bob2", "BobSecure2!")
        bob_headers = _auth_header(bob_tokens)

        r = client.delete(f"/api/v1/issues/{issue_id}", headers=bob_headers)
        assert r.status_code == 403


class TestIssueTags:
    """Tests for tag creation and update via issue endpoints."""

    def test_create_issue_with_tags(self, client: TestClient, auth_tokens: dict) -> None:
        headers = _auth_header(auth_tokens)
        r = client.post("/api/v1/projects", json={"title": "Tag Project"}, headers=headers)
        pid = r.json()["id"]

        r = client.post("/api/v1/issues", json={
            "title": "Tagged",
            "description": "Has tags",
            "status": "open",
            "priority": "medium",
            "project_id": pid,
            "tags": ["bug", "frontend", "urgent"],
        }, headers=headers)
        assert r.status_code == 201
        issue_id = r.json()["id"]

        # Fetch the issue to verify tags (create response may not eager-load them)
        r = client.get(f"/api/v1/issues/{issue_id}", headers=headers)
        assert r.status_code == 200
        tag_names = [t["name"] for t in r.json()["tags"]]
        assert "bug" in tag_names
        assert "frontend" in tag_names
        assert "urgent" in tag_names

    def test_update_issue_tags(self, client: TestClient, auth_tokens: dict) -> None:
        headers = _auth_header(auth_tokens)
        r = client.post("/api/v1/projects", json={"title": "Tag Update Proj"}, headers=headers)
        pid = r.json()["id"]

        r = client.post("/api/v1/issues", json={
            "title": "Taggable",
            "description": "Will update",
            "status": "open",
            "priority": "low",
            "project_id": pid,
            "tags": ["alpha", "beta"],
        }, headers=headers)
        issue_id = r.json()["id"]

        # Update tags
        r = client.patch(f"/api/v1/issues/{issue_id}", json={"tags": ["gamma"]}, headers=headers)
        assert r.status_code == 200
        tag_names = [t["name"] for t in r.json()["tags"]]
        assert tag_names == ["gamma"]

    def test_clear_tags_with_empty_list(self, client: TestClient, auth_tokens: dict) -> None:
        headers = _auth_header(auth_tokens)
        r = client.post("/api/v1/projects", json={"title": "Clear Tags"}, headers=headers)
        pid = r.json()["id"]

        r = client.post("/api/v1/issues", json={
            "title": "Will clear",
            "description": "Tags",
            "status": "open",
            "priority": "medium",
            "project_id": pid,
            "tags": ["remove-me"],
        }, headers=headers)
        issue_id = r.json()["id"]

        # Clear all tags
        r = client.patch(f"/api/v1/issues/{issue_id}", json={"tags": []}, headers=headers)
        assert r.status_code == 200
        assert r.json()["tags"] == []

    def test_null_tags_leaves_unchanged(self, client: TestClient, auth_tokens: dict) -> None:
        headers = _auth_header(auth_tokens)
        r = client.post("/api/v1/projects", json={"title": "Null Tags"}, headers=headers)
        pid = r.json()["id"]

        r = client.post("/api/v1/issues", json={
            "title": "Keep tags",
            "description": "D",
            "status": "open",
            "priority": "medium",
            "project_id": pid,
            "tags": ["keep"],
        }, headers=headers)
        issue_id = r.json()["id"]

        # Patch without tags field
        r = client.patch(
            f"/api/v1/issues/{issue_id}",
            json={"title": "Updated title"}, headers=headers,
        )
        assert r.status_code == 200
        tag_names = [t["name"] for t in r.json()["tags"]]
        assert "keep" in tag_names

    def test_filter_issues_by_tag(self, client: TestClient, auth_tokens: dict) -> None:
        headers = _auth_header(auth_tokens)
        r = client.post("/api/v1/projects", json={"title": "Filter Proj"}, headers=headers)
        pid = r.json()["id"]

        # Issue with "api" tag
        client.post("/api/v1/issues", json={
            "title": "API work",
            "description": "D",
            "status": "open",
            "priority": "high",
            "project_id": pid,
            "tags": ["api"],
        }, headers=headers)

        # Issue with "ui" tag
        client.post("/api/v1/issues", json={
            "title": "UI work",
            "description": "D",
            "status": "open",
            "priority": "low",
            "project_id": pid,
            "tags": ["ui"],
        }, headers=headers)

        # Filter by tag
        r = client.get("/api/v1/issues", params={"tag": "api", "project_id": pid}, headers=headers)
        assert r.status_code == 200
        items = r.json()["items"]
        assert len(items) == 1
        assert items[0]["title"] == "API work"

    def test_filter_issues_by_assignee(self, client: TestClient, auth_tokens: dict) -> None:
        headers = _auth_header(auth_tokens)
        # Get current user ID
        me = client.get("/api/v1/auth/me", headers=headers).json()

        r = client.post("/api/v1/projects", json={"title": "Assignee Proj"}, headers=headers)
        pid = r.json()["id"]

        # Issue assigned to me
        client.post("/api/v1/issues", json={
            "title": "Assigned",
            "description": "D",
            "status": "open",
            "priority": "medium",
            "project_id": pid,
            "assignee_id": me["id"],
        }, headers=headers)

        # Unassigned issue
        client.post("/api/v1/issues", json={
            "title": "Unassigned",
            "description": "D",
            "status": "open",
            "priority": "medium",
            "project_id": pid,
        }, headers=headers)

        # Filter by assignee
        r = client.get(
            "/api/v1/issues",
            params={"assignee": me["id"], "project_id": pid},
            headers=headers,
        )
        assert r.status_code == 200
        items = r.json()["items"]
        assert len(items) == 1
        assert items[0]["title"] == "Assigned"
