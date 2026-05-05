"""Tests for user profile endpoints.

Covers GET /users/me, PATCH /users/me, POST /users/me/change-password.
"""

from __future__ import annotations

from fastapi.testclient import TestClient


def _auth_header(tokens: dict) -> dict[str, str]:
    return {"Authorization": f"Bearer {tokens['access_token']}"}


class TestGetMe:
    def test_returns_current_user(self, client: TestClient, auth_tokens: dict) -> None:
        r = client.get("/api/v1/users/me", headers=_auth_header(auth_tokens))
        assert r.status_code == 200
        body = r.json()
        assert body["email"] == "alice@example.com"
        assert body["username"] == "alice"
        assert "hashed_password" not in body

    def test_requires_auth(self, client: TestClient) -> None:
        r = client.get("/api/v1/users/me")
        assert r.status_code == 401


class TestUpdateProfile:
    def test_update_username(self, client: TestClient, auth_tokens: dict) -> None:
        headers = _auth_header(auth_tokens)
        r = client.patch("/api/v1/users/me", json={"username": "alice_new"}, headers=headers)
        assert r.status_code == 200
        assert r.json()["username"] == "alice_new"

    def test_update_username_persists(self, client: TestClient, auth_tokens: dict) -> None:
        headers = _auth_header(auth_tokens)
        client.patch("/api/v1/users/me", json={"username": "renamed"}, headers=headers)
        r = client.get("/api/v1/users/me", headers=headers)
        assert r.json()["username"] == "renamed"

    def test_duplicate_username_returns_400(self, client: TestClient, auth_tokens: dict) -> None:
        headers = _auth_header(auth_tokens)
        # Register another user
        client.post("/api/v1/auth/register", json={
            "email": "bob@example.com", "username": "bob", "password": "AnotherPass1!"
        })
        # Try to take bob's username
        r = client.patch("/api/v1/users/me", json={"username": "bob"}, headers=headers)
        assert r.status_code == 400

    def test_invalid_username_format(self, client: TestClient, auth_tokens: dict) -> None:
        headers = _auth_header(auth_tokens)
        r = client.patch("/api/v1/users/me", json={"username": "ab"}, headers=headers)
        assert r.status_code == 422  # too short

    def test_requires_auth(self, client: TestClient) -> None:
        r = client.patch("/api/v1/users/me", json={"username": "hacker"})
        assert r.status_code == 401


class TestChangePassword:
    def test_change_password_success(
        self, client: TestClient, auth_tokens: dict, user_payload: dict,
    ) -> None:
        headers = _auth_header(auth_tokens)
        r = client.post("/api/v1/users/me/change-password", json={
            "current_password": user_payload["password"],
            "new_password": "NewSecure2@Pass",
        }, headers=headers)
        assert r.status_code == 204

        # Can login with new password
        r = client.post("/api/v1/auth/login", data={
            "username": user_payload["email"],
            "password": "NewSecure2@Pass",
        })
        assert r.status_code == 200

    def test_wrong_current_password(self, client: TestClient, auth_tokens: dict) -> None:
        headers = _auth_header(auth_tokens)
        r = client.post("/api/v1/users/me/change-password", json={
            "current_password": "WrongPassword1!",
            "new_password": "NewSecure2@Pass",
        }, headers=headers)
        assert r.status_code in (400, 401, 403)

    def test_weak_new_password(
        self, client: TestClient, auth_tokens: dict, user_payload: dict,
    ) -> None:
        headers = _auth_header(auth_tokens)
        r = client.post("/api/v1/users/me/change-password", json={
            "current_password": user_payload["password"],
            "new_password": "weak",
        }, headers=headers)
        assert r.status_code == 422

    def test_requires_auth(self, client: TestClient) -> None:
        r = client.post("/api/v1/users/me/change-password", json={
            "current_password": "x", "new_password": "y",
        })
        assert r.status_code == 401
