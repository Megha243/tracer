"""Tests for the projects API."""

from __future__ import annotations

from fastapi.testclient import TestClient


def _auth_header(tokens: dict) -> dict[str, str]:
    return {"Authorization": f"Bearer {tokens['access_token']}"}


def _get_user_id(client: TestClient, tokens: dict) -> str:
    r = client.get("/api/v1/auth/me", headers=_auth_header(tokens))
    assert r.status_code == 200
    return r.json()["id"]


def test_projects_requires_auth(client: TestClient) -> None:
    r = client.get("/api/v1/projects")
    assert r.status_code == 401


def test_create_list_get_update_delete_project(client: TestClient, auth_tokens: dict) -> None:
    headers = _auth_header(auth_tokens)

    # Create
    payload = {"title": "My Project", "description": "A test project"}
    r = client.post("/api/v1/projects", json=payload, headers=headers)
    assert r.status_code == 201, r.text
    created = r.json()
    assert created["title"] == "My Project"
    assert created["description"] == "A test project"
    assert len(created["members"]) == 1  # creator auto-added
    project_id = created["id"]

    # List
    r = client.get("/api/v1/projects", headers=headers)
    assert r.status_code == 200
    projects = r.json()
    assert any(p["id"] == project_id for p in projects)

    # Get
    r = client.get(f"/api/v1/projects/{project_id}", headers=headers)
    assert r.status_code == 200
    assert r.json()["id"] == project_id

    # Update
    r = client.patch(
        f"/api/v1/projects/{project_id}",
        json={"title": "Updated Project"},
        headers=headers,
    )
    assert r.status_code == 200
    assert r.json()["title"] == "Updated Project"

    # Delete
    r = client.delete(f"/api/v1/projects/{project_id}", headers=headers)
    assert r.status_code == 204

    # Get after delete → 404
    r = client.get(f"/api/v1/projects/{project_id}", headers=headers)
    assert r.status_code == 404


def test_project_not_found(client: TestClient, auth_tokens: dict) -> None:
    r = client.get("/api/v1/projects/9999", headers=_auth_header(auth_tokens))
    assert r.status_code == 404


def test_create_issue_in_project(client: TestClient, auth_tokens: dict) -> None:
    headers = _auth_header(auth_tokens)
    user_id = _get_user_id(client, auth_tokens)

    # Create project
    r = client.post(
        "/api/v1/projects",
        json={"title": "Issue Project"},
        headers=headers,
    )
    assert r.status_code == 201
    project_id = r.json()["id"]

    # Create issue linked to project
    issue_payload = {
        "title": "Bug in project",
        "description": "Something broke",
        "assignee_id": user_id,
        "project_id": project_id,
    }
    r = client.post("/api/v1/issues", json=issue_payload, headers=headers)
    assert r.status_code == 201
    assert r.json()["project_id"] == project_id

    # List issues filtered by project
    r = client.get(f"/api/v1/issues?project_id={project_id}", headers=headers)
    assert r.status_code == 200
    assert len(r.json()) >= 1


# ── Membership tests ──────────────────────────────────────────────────────────


def _register_and_verify(client: TestClient, email: str, username: str) -> dict:
    """Register and verify a second user, return their token dict."""
    from uuid import UUID  # noqa: F811

    import anyio

    from app.core.database import get_db  # noqa: E402
    from app.repositories.user import UserRepository  # noqa: E402

    payload = {"email": email, "username": username, "password": "SuperSecret1!"}
    r = client.post("/api/v1/auth/register", json=payload)
    assert r.status_code == 201, r.text
    user_id = UUID(r.json()["id"])

    async def _verify():
        override_get_db = client.app.dependency_overrides[get_db]  # type: ignore[attr-defined]
        async for db in override_get_db():
            user = await UserRepository(db).get_by_id(user_id)
            assert user is not None
            user.is_verified = True
            await UserRepository(db).update(user=user)
            break

    anyio.run(_verify)

    r = client.post(
        "/api/v1/auth/login",
        data={"username": email, "password": "SuperSecret1!"},
    )
    assert r.status_code == 200, r.text
    tokens = r.json()
    client.cookies.clear()
    # Re-set CSRF token after clearing cookies
    client.cookies.set("csrf_token", "test-csrf-token")
    return tokens


def test_add_member_to_project(client: TestClient, auth_tokens: dict) -> None:
    headers = _auth_header(auth_tokens)

    # Create project
    r = client.post(
        "/api/v1/projects",
        json={"title": "Team Project"},
        headers=headers,
    )
    assert r.status_code == 201
    project_id = r.json()["id"]

    # Register a second user
    _register_and_verify(client, "bob@example.com", "bob")

    # Add second user as member
    r = client.post(
        f"/api/v1/projects/{project_id}/members",
        json={"email": "bob@example.com"},
        headers=headers,
    )
    assert r.status_code == 204

    # List members should now include bob
    r = client.get(f"/api/v1/projects/{project_id}/members", headers=headers)
    assert r.status_code == 200
    usernames = [m["username"] for m in r.json()]
    assert "bob" in usernames


def test_remove_member_from_project(client: TestClient, auth_tokens: dict) -> None:
    headers = _auth_header(auth_tokens)

    # Create project
    r = client.post(
        "/api/v1/projects",
        json={"title": "Removal Project"},
        headers=headers,
    )
    assert r.status_code == 201
    project_id = r.json()["id"]

    # Register and add a second user
    bob_tokens = _register_and_verify(client, "charlie@example.com", "charlie")
    r = client.post(
        f"/api/v1/projects/{project_id}/members",
        json={"email": "charlie@example.com"},
        headers=headers,
    )
    assert r.status_code == 204

    # Get bob's user id
    bob_headers = {"Authorization": f"Bearer {bob_tokens['access_token']}"}
    r = client.get("/api/v1/auth/me", headers=bob_headers)
    bob_id = r.json()["id"]

    # Remove member
    r = client.request(
        "DELETE",
        f"/api/v1/projects/{project_id}/members",
        json={"user_id": bob_id},
        headers=headers,
    )
    assert r.status_code == 204

    # Verify removed
    r = client.get(f"/api/v1/projects/{project_id}/members", headers=headers)
    assert r.status_code == 200
    usernames = [m["username"] for m in r.json()]
    assert "charlie" not in usernames


def test_non_creator_cannot_add_member(client: TestClient, auth_tokens: dict) -> None:
    headers = _auth_header(auth_tokens)

    # Create project as alice
    r = client.post(
        "/api/v1/projects",
        json={"title": "Alice Only Project"},
        headers=headers,
    )
    assert r.status_code == 201
    project_id = r.json()["id"]

    # Register a second user (dave)
    dave_tokens = _register_and_verify(client, "dave@example.com", "dave")
    dave_headers = {"Authorization": f"Bearer {dave_tokens['access_token']}"}

    # Register a third user to try adding
    _register_and_verify(client, "eve@example.com", "eve")

    # Dave (non-creator) tries to add eve → should fail
    r = client.post(
        f"/api/v1/projects/{project_id}/members",
        json={"email": "eve@example.com"},
        headers=dave_headers,
    )
    assert r.status_code == 403


def test_non_creator_cannot_remove_member(client: TestClient, auth_tokens: dict) -> None:
    headers = _auth_header(auth_tokens)

    # Create project
    r = client.post(
        "/api/v1/projects",
        json={"title": "Protected Project"},
        headers=headers,
    )
    assert r.status_code == 201
    project_id = r.json()["id"]

    # Register frank, add as member
    frank_tokens = _register_and_verify(client, "frank@example.com", "frank")
    r = client.post(
        f"/api/v1/projects/{project_id}/members",
        json={"email": "frank@example.com"},
        headers=headers,
    )
    assert r.status_code == 204

    # Get alice's id (creator)
    alice_id = _get_user_id(client, auth_tokens)

    # Frank tries to remove alice → should fail
    frank_headers = {"Authorization": f"Bearer {frank_tokens['access_token']}"}
    r = client.request(
        "DELETE",
        f"/api/v1/projects/{project_id}/members",
        json={"user_id": alice_id},
        headers=frank_headers,
    )
    assert r.status_code == 403


# ── OWNER role bypass tests ───────────────────────────────────────────────────


def _promote_to_owner(client: TestClient, user_id: str) -> None:
    """Promote a user to OWNER role directly in the DB."""
    from uuid import UUID

    import anyio

    from app.core.database import get_db
    from app.repositories.user import UserRepository

    async def _promote():
        override = client.app.dependency_overrides[get_db]
        async for db in override():
            user = await UserRepository(db).get_by_id(UUID(user_id))
            user.role = "owner"
            await UserRepository(db).update(user=user)
            break

    anyio.run(_promote)


def test_owner_can_update_any_project(client: TestClient, auth_tokens: dict) -> None:
    """A user with OWNER role can update projects they didn't create."""
    headers = _auth_header(auth_tokens)

    # Alice creates a project
    r = client.post(
        "/api/v1/projects",
        json={"title": "Alice Project"},
        headers=headers,
    )
    assert r.status_code == 201
    project_id = r.json()["id"]

    # Create an owner user
    owner_tokens = _register_and_verify(
        client, "projowner@example.com", "projowner"
    )
    owner_id = _get_user_id(client, owner_tokens)
    _promote_to_owner(client, owner_id)

    # Owner updates alice's project
    owner_headers = _auth_header(owner_tokens)
    r = client.patch(
        f"/api/v1/projects/{project_id}",
        json={"title": "Owner Updated"},
        headers=owner_headers,
    )
    assert r.status_code == 200
    assert r.json()["title"] == "Owner Updated"


def test_owner_can_delete_any_project(client: TestClient, auth_tokens: dict) -> None:
    """A user with OWNER role can delete projects they didn't create."""
    headers = _auth_header(auth_tokens)

    # Alice creates a project
    r = client.post(
        "/api/v1/projects",
        json={"title": "Delete Me Project"},
        headers=headers,
    )
    assert r.status_code == 201
    project_id = r.json()["id"]

    # Create an owner user
    owner_tokens = _register_and_verify(
        client, "projowner2@example.com", "projowner2"
    )
    owner_id = _get_user_id(client, owner_tokens)
    _promote_to_owner(client, owner_id)

    # Owner deletes alice's project
    owner_headers = _auth_header(owner_tokens)
    r = client.delete(f"/api/v1/projects/{project_id}", headers=owner_headers)
    assert r.status_code == 204


def test_owner_can_add_member_to_any_project(
    client: TestClient, auth_tokens: dict
) -> None:
    """OWNER role can add members even if not the project creator."""
    headers = _auth_header(auth_tokens)

    # Alice creates a project
    r = client.post(
        "/api/v1/projects",
        json={"title": "Owner Add Member"},
        headers=headers,
    )
    assert r.status_code == 201
    project_id = r.json()["id"]

    # Create owner user + a regular user to add
    owner_tokens = _register_and_verify(
        client, "projowner3@example.com", "projowner3"
    )
    owner_id = _get_user_id(client, owner_tokens)
    _promote_to_owner(client, owner_id)

    _register_and_verify(client, "newmember@example.com", "newmember")

    # Owner adds newmember to alice's project
    owner_headers = _auth_header(owner_tokens)
    r = client.post(
        f"/api/v1/projects/{project_id}/members",
        json={"email": "newmember@example.com"},
        headers=owner_headers,
    )
    assert r.status_code == 204

    # Verify member was added
    r = client.get(
        f"/api/v1/projects/{project_id}/members", headers=owner_headers
    )
    assert r.status_code == 200
    usernames = [m["username"] for m in r.json()]
    assert "newmember" in usernames


def test_owner_can_remove_member_from_any_project(
    client: TestClient, auth_tokens: dict
) -> None:
    """OWNER role can remove members from projects they didn't create."""
    headers = _auth_header(auth_tokens)

    # Alice creates project + adds a member
    r = client.post(
        "/api/v1/projects",
        json={"title": "Owner Remove Member"},
        headers=headers,
    )
    assert r.status_code == 201
    project_id = r.json()["id"]

    target_tokens = _register_and_verify(
        client, "removable@example.com", "removable"
    )
    target_id = _get_user_id(client, target_tokens)
    r = client.post(
        f"/api/v1/projects/{project_id}/members",
        json={"email": "removable@example.com"},
        headers=headers,
    )
    assert r.status_code == 204

    # Create owner user
    owner_tokens = _register_and_verify(
        client, "projowner4@example.com", "projowner4"
    )
    owner_id = _get_user_id(client, owner_tokens)
    _promote_to_owner(client, owner_id)

    # Owner removes the member
    owner_headers = _auth_header(owner_tokens)
    r = client.request(
        "DELETE",
        f"/api/v1/projects/{project_id}/members",
        json={"user_id": target_id},
        headers=owner_headers,
    )
    assert r.status_code == 204


def test_non_creator_non_owner_cannot_update_project(
    client: TestClient, auth_tokens: dict
) -> None:
    """A regular member cannot update the project."""
    headers = _auth_header(auth_tokens)

    r = client.post(
        "/api/v1/projects",
        json={"title": "No Update"},
        headers=headers,
    )
    assert r.status_code == 201
    project_id = r.json()["id"]

    # Register regular user and add as member
    reg_tokens = _register_and_verify(
        client, "regular@example.com", "regular"
    )
    r = client.post(
        f"/api/v1/projects/{project_id}/members",
        json={"email": "regular@example.com"},
        headers=headers,
    )
    assert r.status_code == 204

    # Regular member tries to update → 403
    reg_headers = _auth_header(reg_tokens)
    r = client.patch(
        f"/api/v1/projects/{project_id}",
        json={"title": "Hacked"},
        headers=reg_headers,
    )
    assert r.status_code == 403


def test_non_creator_non_owner_cannot_delete_project(
    client: TestClient, auth_tokens: dict
) -> None:
    """A regular member cannot delete the project."""
    headers = _auth_header(auth_tokens)

    r = client.post(
        "/api/v1/projects",
        json={"title": "No Delete"},
        headers=headers,
    )
    assert r.status_code == 201
    project_id = r.json()["id"]

    reg_tokens = _register_and_verify(
        client, "regular2@example.com", "regular2"
    )
    r = client.post(
        f"/api/v1/projects/{project_id}/members",
        json={"email": "regular2@example.com"},
        headers=headers,
    )
    assert r.status_code == 204

    reg_headers = _auth_header(reg_tokens)
    r = client.delete(f"/api/v1/projects/{project_id}", headers=reg_headers)
    assert r.status_code == 403
