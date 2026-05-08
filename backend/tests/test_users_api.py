"""Integration tests for the users API."""

from __future__ import annotations

from fastapi.testclient import TestClient


def _auth_header(tokens: dict) -> dict[str, str]:
    return {"Authorization": f"Bearer {tokens['access_token']}"}


def test_list_users_requires_auth(client: TestClient) -> None:
    r = client.get("/api/v1/users")
    assert r.status_code == 401


def test_list_users_returns_current_user(
    client: TestClient, auth_tokens: dict
) -> None:
    r = client.get("/api/v1/users", headers=_auth_header(auth_tokens))
    assert r.status_code == 200
    users = r.json()
    assert len(users) >= 1
    # The verified test user should be in the list
    emails = [u["email"] for u in users]
    assert "alice@example.com" in emails


def test_list_users_does_not_expose_password(
    client: TestClient, auth_tokens: dict
) -> None:
    r = client.get("/api/v1/users", headers=_auth_header(auth_tokens))
    assert r.status_code == 200
    for user in r.json():
        assert "password" not in user
        assert "hashed_password" not in user


def test_list_users_includes_expected_fields(
    client: TestClient, auth_tokens: dict
) -> None:
    r = client.get("/api/v1/users", headers=_auth_header(auth_tokens))
    assert r.status_code == 200
    user = r.json()[0]
    assert "id" in user
    assert "email" in user
    assert "username" in user
