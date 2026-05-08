"""Integration tests for the invitations API.

Tests the full invitation lifecycle: invite → list → accept/revoke.
Uses a real TestClient against in-memory SQLite.
"""

from __future__ import annotations

from uuid import UUID

import anyio
from fastapi.testclient import TestClient

from app.core.database import get_db
from app.repositories.user import UserRepository


def _auth_header(tokens: dict) -> dict[str, str]:
    return {"Authorization": f"Bearer {tokens['access_token']}"}


def _register_and_verify(client: TestClient, email: str, username: str) -> dict:
    """Register, verify, and login a user. Returns token dict."""
    payload = {"email": email, "username": username, "password": "SuperSecret1!"}
    r = client.post("/api/v1/auth/register", json=payload)
    assert r.status_code == 201, r.text
    user_id = UUID(r.json()["id"])

    async def _verify():
        override_get_db = client.app.dependency_overrides[get_db]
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


def _get_user_id(client: TestClient, tokens: dict) -> str:
    r = client.get("/api/v1/auth/me", headers=_auth_header(tokens))
    assert r.status_code == 200
    return r.json()["id"]


def _create_project(client: TestClient, tokens: dict, title: str = "Test Project") -> int:
    r = client.post(
        "/api/v1/projects",
        json={"title": title},
        headers=_auth_header(tokens),
    )
    assert r.status_code == 201, r.text
    return r.json()["id"]


# ── Invite member ─────────────────────────────────────────────────────────────


def test_invite_member_happy_path(client: TestClient, auth_tokens: dict) -> None:
    headers = _auth_header(auth_tokens)
    project_id = _create_project(client, auth_tokens)

    # Register a second user (to be invited)
    _register_and_verify(client, "inv_bob@example.com", "inv_bob")

    r = client.post(
        f"/api/v1/projects/{project_id}/invitations",
        json={"email": "inv_bob@example.com"},
        headers=headers,
    )
    assert r.status_code == 201
    body = r.json()
    assert body["invitee_email"] == "inv_bob@example.com"
    assert body["project_id"] == project_id
    assert body["status"] == "pending"
    # token is included so the accept flow can work in tests
    assert "token" in body


def test_invite_nonexistent_user_returns_404(client: TestClient, auth_tokens: dict) -> None:
    project_id = _create_project(client, auth_tokens)

    r = client.post(
        f"/api/v1/projects/{project_id}/invitations",
        json={"email": "nobody@example.com"},
        headers=_auth_header(auth_tokens),
    )
    assert r.status_code == 404
    assert "No user found" in r.json()["detail"]


def test_invite_existing_member_returns_400(client: TestClient, auth_tokens: dict) -> None:
    """Creator is already a member — inviting themselves should fail."""
    project_id = _create_project(client, auth_tokens)
    me = client.get("/api/v1/auth/me", headers=_auth_header(auth_tokens))
    my_email = me.json()["email"]

    r = client.post(
        f"/api/v1/projects/{project_id}/invitations",
        json={"email": my_email},
        headers=_auth_header(auth_tokens),
    )
    assert r.status_code == 400
    assert "already a member" in r.json()["detail"]


def test_invite_duplicate_pending_returns_400(client: TestClient, auth_tokens: dict) -> None:
    headers = _auth_header(auth_tokens)
    project_id = _create_project(client, auth_tokens)

    _register_and_verify(client, "dup_inv@example.com", "dup_inv")

    # First invite
    r = client.post(
        f"/api/v1/projects/{project_id}/invitations",
        json={"email": "dup_inv@example.com"},
        headers=headers,
    )
    assert r.status_code == 201

    # Duplicate invite
    r = client.post(
        f"/api/v1/projects/{project_id}/invitations",
        json={"email": "dup_inv@example.com"},
        headers=headers,
    )
    assert r.status_code == 400
    assert "already pending" in r.json()["detail"]


def test_invite_non_creator_returns_403(client: TestClient, auth_tokens: dict) -> None:
    project_id = _create_project(client, auth_tokens)

    # Register a non-creator user
    member_tokens = _register_and_verify(client, "noncreator@example.com", "noncreator")

    # Register a third user to invite
    _register_and_verify(client, "target@example.com", "target")

    # Non-creator tries to invite → 403
    r = client.post(
        f"/api/v1/projects/{project_id}/invitations",
        json={"email": "target@example.com"},
        headers=_auth_header(member_tokens),
    )
    assert r.status_code == 403


def test_invite_requires_auth(client: TestClient, auth_tokens: dict) -> None:
    project_id = _create_project(client, auth_tokens)
    r = client.post(
        f"/api/v1/projects/{project_id}/invitations",
        json={"email": "x@example.com"},
    )
    assert r.status_code == 401


# ── List pending invitations ──────────────────────────────────────────────────


def test_list_pending_invitations(client: TestClient, auth_tokens: dict) -> None:
    headers = _auth_header(auth_tokens)
    project_id = _create_project(client, auth_tokens)

    _register_and_verify(client, "list_inv1@example.com", "list_inv1")
    _register_and_verify(client, "list_inv2@example.com", "list_inv2")

    for email in ["list_inv1@example.com", "list_inv2@example.com"]:
        r = client.post(
            f"/api/v1/projects/{project_id}/invitations",
            json={"email": email},
            headers=headers,
        )
        assert r.status_code == 201

    r = client.get(f"/api/v1/projects/{project_id}/invitations", headers=headers)
    assert r.status_code == 200
    assert len(r.json()) == 2
    assert all(inv["status"] == "pending" for inv in r.json())


def test_list_invitations_nonexistent_project_404(
    client: TestClient, auth_tokens: dict
) -> None:
    r = client.get(
        "/api/v1/projects/99999/invitations",
        headers=_auth_header(auth_tokens),
    )
    assert r.status_code == 404


def test_list_invitations_non_member_403(client: TestClient, auth_tokens: dict) -> None:
    project_id = _create_project(client, auth_tokens)

    outsider = _register_and_verify(client, "outsider@example.com", "outsider")
    r = client.get(
        f"/api/v1/projects/{project_id}/invitations",
        headers=_auth_header(outsider),
    )
    assert r.status_code == 403


# ── Accept invitation ─────────────────────────────────────────────────────────


def test_accept_invitation_happy_path(client: TestClient, auth_tokens: dict) -> None:
    headers = _auth_header(auth_tokens)
    project_id = _create_project(client, auth_tokens)

    invitee_tokens = _register_and_verify(
        client, "accepter@example.com", "accepter"
    )

    # Invite
    r = client.post(
        f"/api/v1/projects/{project_id}/invitations",
        json={"email": "accepter@example.com"},
        headers=headers,
    )
    assert r.status_code == 201
    token = r.json()["token"]

    # Accept
    r = client.post(
        f"/api/v1/invitations/accept?token={token}",
        headers=_auth_header(invitee_tokens),
    )
    assert r.status_code == 200
    assert r.json()["status"] == "accepted"

    # Verify user is now a project member
    r = client.get(
        f"/api/v1/projects/{project_id}/members",
        headers=_auth_header(invitee_tokens),
    )
    assert r.status_code == 200
    user_ids = [m["user_id"] for m in r.json()]
    invitee_id = _get_user_id(client, invitee_tokens)
    assert invitee_id in user_ids


def test_accept_invitation_wrong_user_403(client: TestClient, auth_tokens: dict) -> None:
    headers = _auth_header(auth_tokens)
    project_id = _create_project(client, auth_tokens)

    # Invite user A
    _register_and_verify(client, "inv_usera@example.com", "inv_usera")
    r = client.post(
        f"/api/v1/projects/{project_id}/invitations",
        json={"email": "inv_usera@example.com"},
        headers=headers,
    )
    token = r.json()["token"]

    # User B tries to accept user A's invitation
    userb_tokens = _register_and_verify(
        client, "inv_userb@example.com", "inv_userb"
    )
    r = client.post(
        f"/api/v1/invitations/accept?token={token}",
        headers=_auth_header(userb_tokens),
    )
    assert r.status_code == 403
    assert "different email" in r.json()["detail"]


def test_accept_invitation_invalid_token_404(
    client: TestClient, auth_tokens: dict
) -> None:
    r = client.post(
        "/api/v1/invitations/accept?token=totally-fake-token-xyz",
        headers=_auth_header(auth_tokens),
    )
    assert r.status_code == 404


def test_accept_invitation_twice_returns_400(
    client: TestClient, auth_tokens: dict
) -> None:
    headers = _auth_header(auth_tokens)
    project_id = _create_project(client, auth_tokens)

    invitee_tokens = _register_and_verify(
        client, "double_accept@example.com", "double_accept"
    )
    r = client.post(
        f"/api/v1/projects/{project_id}/invitations",
        json={"email": "double_accept@example.com"},
        headers=headers,
    )
    token = r.json()["token"]

    # First accept
    r = client.post(
        f"/api/v1/invitations/accept?token={token}",
        headers=_auth_header(invitee_tokens),
    )
    assert r.status_code == 200

    # Second accept → 400
    r = client.post(
        f"/api/v1/invitations/accept?token={token}",
        headers=_auth_header(invitee_tokens),
    )
    assert r.status_code == 400
    assert "already been" in r.json()["detail"]


# ── Revoke invitation ─────────────────────────────────────────────────────────


def test_revoke_invitation_happy_path(client: TestClient, auth_tokens: dict) -> None:
    headers = _auth_header(auth_tokens)
    project_id = _create_project(client, auth_tokens)

    _register_and_verify(client, "revokee@example.com", "revokee")
    r = client.post(
        f"/api/v1/projects/{project_id}/invitations",
        json={"email": "revokee@example.com"},
        headers=headers,
    )
    invitation_id = r.json()["id"]

    # Revoke
    r = client.delete(
        f"/api/v1/projects/{project_id}/invitations/{invitation_id}",
        headers=headers,
    )
    assert r.status_code == 204

    # List should now be empty
    r = client.get(
        f"/api/v1/projects/{project_id}/invitations",
        headers=headers,
    )
    assert r.status_code == 200
    assert len(r.json()) == 0


def test_revoke_non_creator_returns_403(client: TestClient, auth_tokens: dict) -> None:
    headers = _auth_header(auth_tokens)
    project_id = _create_project(client, auth_tokens)

    _register_and_verify(client, "rev_target@example.com", "rev_target")
    r = client.post(
        f"/api/v1/projects/{project_id}/invitations",
        json={"email": "rev_target@example.com"},
        headers=headers,
    )
    invitation_id = r.json()["id"]

    outsider = _register_and_verify(
        client, "rev_outsider@example.com", "rev_outsider"
    )
    r = client.delete(
        f"/api/v1/projects/{project_id}/invitations/{invitation_id}",
        headers=_auth_header(outsider),
    )
    assert r.status_code == 403


def test_revoke_nonexistent_invitation_404(
    client: TestClient, auth_tokens: dict
) -> None:
    project_id = _create_project(client, auth_tokens)
    r = client.delete(
        f"/api/v1/projects/{project_id}/invitations/99999",
        headers=_auth_header(auth_tokens),
    )
    assert r.status_code == 404


def test_revoke_already_accepted_returns_400(
    client: TestClient, auth_tokens: dict
) -> None:
    headers = _auth_header(auth_tokens)
    project_id = _create_project(client, auth_tokens)

    invitee_tokens = _register_and_verify(
        client, "rev_accepted@example.com", "rev_accepted"
    )
    r = client.post(
        f"/api/v1/projects/{project_id}/invitations",
        json={"email": "rev_accepted@example.com"},
        headers=headers,
    )
    token = r.json()["token"]
    invitation_id = r.json()["id"]

    # Accept first
    client.post(
        f"/api/v1/invitations/accept?token={token}",
        headers=_auth_header(invitee_tokens),
    )

    # Then try to revoke
    r = client.delete(
        f"/api/v1/projects/{project_id}/invitations/{invitation_id}",
        headers=headers,
    )
    assert r.status_code == 400
    assert "pending" in r.json()["detail"].lower()


def test_accept_revoked_invitation_returns_400(
    client: TestClient, auth_tokens: dict
) -> None:
    headers = _auth_header(auth_tokens)
    project_id = _create_project(client, auth_tokens)

    invitee_tokens = _register_and_verify(
        client, "rev_then_accept@example.com", "rev_then_accept"
    )
    r = client.post(
        f"/api/v1/projects/{project_id}/invitations",
        json={"email": "rev_then_accept@example.com"},
        headers=headers,
    )
    token = r.json()["token"]
    invitation_id = r.json()["id"]

    # Revoke first
    client.delete(
        f"/api/v1/projects/{project_id}/invitations/{invitation_id}",
        headers=headers,
    )

    # Then try to accept
    r = client.post(
        f"/api/v1/invitations/accept?token={token}",
        headers=_auth_header(invitee_tokens),
    )
    assert r.status_code == 400
    assert "already been" in r.json()["detail"]
