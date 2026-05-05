"""Tests for project pin/unpin and project tag management endpoints."""

from __future__ import annotations

from fastapi.testclient import TestClient


def _auth_header(tokens: dict) -> dict[str, str]:
    return {"Authorization": f"Bearer {tokens['access_token']}"}


def _create_project(
    client: TestClient, headers: dict, title: str = "Test Project",
) -> dict:
    r = client.post(
        "/api/v1/projects",
        json={"title": title, "description": "desc"}, headers=headers,
    )
    assert r.status_code == 201, r.text
    return r.json()


class TestPinUnpin:
    def test_pin_project(self, client: TestClient, auth_tokens: dict) -> None:
        headers = _auth_header(auth_tokens)
        project = _create_project(client, headers)
        pid = project["id"]

        r = client.post(f"/api/v1/projects/{pid}/pin", headers=headers)
        assert r.status_code in (200, 201, 204)

        # Verify it's pinned
        r = client.get(f"/api/v1/projects/{pid}", headers=headers)
        assert r.status_code == 200
        assert r.json()["is_pinned"] is True

    def test_unpin_project(self, client: TestClient, auth_tokens: dict) -> None:
        headers = _auth_header(auth_tokens)
        project = _create_project(client, headers)
        pid = project["id"]

        # Pin first
        client.post(f"/api/v1/projects/{pid}/pin", headers=headers)
        # Unpin
        r = client.delete(f"/api/v1/projects/{pid}/pin", headers=headers)
        assert r.status_code in (200, 204)

        # Verify not pinned
        r = client.get(f"/api/v1/projects/{pid}", headers=headers)
        assert r.json()["is_pinned"] is False

    def test_pin_nonexistent_project(self, client: TestClient, auth_tokens: dict) -> None:
        headers = _auth_header(auth_tokens)
        r = client.post("/api/v1/projects/9999/pin", headers=headers)
        assert r.status_code == 404

    def test_pin_requires_auth(self, client: TestClient) -> None:
        r = client.post("/api/v1/projects/1/pin")
        assert r.status_code == 401

    def test_double_pin_is_idempotent(self, client: TestClient, auth_tokens: dict) -> None:
        headers = _auth_header(auth_tokens)
        project = _create_project(client, headers)
        pid = project["id"]

        r1 = client.post(f"/api/v1/projects/{pid}/pin", headers=headers)
        r2 = client.post(f"/api/v1/projects/{pid}/pin", headers=headers)
        # Both should succeed (idempotent)
        assert r1.status_code in (200, 201, 204)
        assert r2.status_code in (200, 201, 204)


class TestProjectTags:
    def test_create_and_list_tags(self, client: TestClient, auth_tokens: dict) -> None:
        headers = _auth_header(auth_tokens)
        project = _create_project(client, headers)
        pid = project["id"]

        # Create tag
        r = client.post(f"/api/v1/projects/{pid}/tags", json={"name": "bug"}, headers=headers)
        assert r.status_code == 201, r.text
        tag = r.json()
        assert tag["name"] == "bug"
        assert tag["project_id"] == pid

        # List tags
        r = client.get(f"/api/v1/projects/{pid}/tags", headers=headers)
        assert r.status_code == 200
        tags = r.json()
        assert any(t["name"] == "bug" for t in tags)

    def test_delete_tag(self, client: TestClient, auth_tokens: dict) -> None:
        headers = _auth_header(auth_tokens)
        project = _create_project(client, headers)
        pid = project["id"]

        # Create
        r = client.post(f"/api/v1/projects/{pid}/tags", json={"name": "feature"}, headers=headers)
        tag_id = r.json()["id"]

        # Delete
        r = client.delete(f"/api/v1/projects/{pid}/tags/{tag_id}", headers=headers)
        assert r.status_code == 204

        # Verify gone
        r = client.get(f"/api/v1/projects/{pid}/tags", headers=headers)
        assert not any(t["id"] == tag_id for t in r.json())

    def test_duplicate_tag_returns_409(self, client: TestClient, auth_tokens: dict) -> None:
        headers = _auth_header(auth_tokens)
        project = _create_project(client, headers)
        pid = project["id"]

        client.post(f"/api/v1/projects/{pid}/tags", json={"name": "backend"}, headers=headers)
        r = client.post(f"/api/v1/projects/{pid}/tags", json={"name": "backend"}, headers=headers)
        assert r.status_code == 409

    def test_tag_name_normalized_lowercase(self, client: TestClient, auth_tokens: dict) -> None:
        headers = _auth_header(auth_tokens)
        project = _create_project(client, headers)
        pid = project["id"]

        r = client.post(f"/api/v1/projects/{pid}/tags", json={"name": "FrontEnd"}, headers=headers)
        assert r.status_code == 201
        assert r.json()["name"] == "frontend"

    def test_tags_require_auth(self, client: TestClient) -> None:
        r = client.get("/api/v1/projects/1/tags")
        assert r.status_code == 401

    def test_tags_nonexistent_project(self, client: TestClient, auth_tokens: dict) -> None:
        headers = _auth_header(auth_tokens)
        r = client.get("/api/v1/projects/9999/tags", headers=headers)
        assert r.status_code == 404

    def test_non_member_cannot_create_tag(self, client: TestClient, auth_tokens: dict) -> None:
        headers = _auth_header(auth_tokens)
        project = _create_project(client, headers)
        pid = project["id"]

        # Register and login a second user
        client.post("/api/v1/auth/register", json={
            "email": "stranger@example.com", "username": "stranger", "password": "StrangerP1!"
        })
        # Verify the second user
        import anyio

        from app.core.database import get_db
        from app.repositories.user import UserRepository

        async def _verify_stranger():
            override_get_db = client.app.dependency_overrides[get_db]
            async for db in override_get_db():
                user = await UserRepository(db).get_by_username("stranger")
                if user:
                    user.is_verified = True
                    await UserRepository(db).update(user=user)
                break

        anyio.run(_verify_stranger)

        r = client.post("/api/v1/auth/login", data={
            "username": "stranger@example.com", "password": "StrangerP1!"
        })
        stranger_tokens = r.json()
        stranger_headers = _auth_header(stranger_tokens)

        # Stranger tries to create a tag on alice's project
        r = client.post(
            f"/api/v1/projects/{pid}/tags",
            json={"name": "hack"}, headers=stranger_headers,
        )
        assert r.status_code == 403

    def test_auto_sync_issue_tags_to_project_tags(
        self, client: TestClient, auth_tokens: dict,
    ) -> None:
        headers = _auth_header(auth_tokens)
        project = _create_project(client, headers)
        pid = project["id"]

        # Create an issue with tags
        r = client.post("/api/v1/issues", json={
            "title": "Tagged issue",
            "description": "Has tags",
            "status": "open",
            "priority": "medium",
            "project_id": pid,
            "tags": ["api", "urgent"],
        }, headers=headers)
        assert r.status_code == 201

        # List project tags — should auto-sync from issue tags
        r = client.get(f"/api/v1/projects/{pid}/tags", headers=headers)
        assert r.status_code == 200
        tag_names = [t["name"] for t in r.json()]
        assert "api" in tag_names
        assert "urgent" in tag_names
