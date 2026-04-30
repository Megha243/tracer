"""Integration tests for auth flows: email verification, password reset.

These test the full HTTP round-trip via TestClient against in-memory SQLite.
Email sending is mocked since there's no SMTP server in tests.
"""

from __future__ import annotations

import hashlib
from unittest.mock import AsyncMock, patch

from fastapi.testclient import TestClient

from app.core.database import get_db
from app.repositories.email_token import EmailTokenRepository


def _auth_header(tokens: dict) -> dict[str, str]:
    return {"Authorization": f"Bearer {tokens['access_token']}"}


def _hash_token(token: str) -> str:
    return hashlib.sha256(token.encode("utf-8")).hexdigest()


# ── Email verification ────────────────────────────────────────────────────────


def test_verify_email_happy_path(client: TestClient, user_payload: dict) -> None:
    """Register → create known token in DB → verify → auto-login."""
    import secrets
    from datetime import UTC, datetime, timedelta
    from uuid import UUID

    import anyio

    # Register (creates an unverified user + email token)
    with patch("app.services.auth.Emailer.send", new_callable=AsyncMock):
        r = client.post("/api/v1/auth/register", json=user_payload)
    assert r.status_code == 201
    user_id = r.json()["id"]

    # Since we can't reverse the SHA-256 hash, create a known token directly
    known_token = secrets.token_urlsafe(48)
    known_hash = _hash_token(known_token)

    async def _create_verify_token():
        override = client.app.dependency_overrides[get_db]
        async for db in override():
            await EmailTokenRepository(db).create(
                user_id=UUID(user_id),
                token_hash=known_hash,
                token_type="verify_email",
                expires_at=datetime.now(UTC) + timedelta(hours=24),
            )
            break

    anyio.run(_create_verify_token)

    # Verify email
    r = client.post(
        "/api/v1/auth/verify-email",
        json={"token": known_token},
    )
    assert r.status_code == 200
    body = r.json()
    assert "access_token" in body
    assert "refresh_token" in body

    # User should now be verified — can login
    r = client.post(
        "/api/v1/auth/login",
        data={
            "username": user_payload["email"],
            "password": user_payload["password"],
        },
    )
    assert r.status_code == 200


def test_verify_email_invalid_token_400(client: TestClient) -> None:
    r = client.post(
        "/api/v1/auth/verify-email",
        json={"token": "a" * 30 + "_invalid_token_xyz"},
    )
    assert r.status_code == 400
    assert "Invalid or expired" in r.json()["detail"]


def test_verify_email_token_too_short_422(client: TestClient) -> None:
    r = client.post(
        "/api/v1/auth/verify-email",
        json={"token": "short"},
    )
    assert r.status_code == 422


# ── Resend verification ───────────────────────────────────────────────────────


def test_resend_verification_returns_204(
    client: TestClient, registered_user: dict
) -> None:
    """Always returns 204 regardless of whether the user exists."""
    r = client.post(
        "/api/v1/auth/resend-verification",
        json={"email": registered_user["email"]},
    )
    assert r.status_code == 204


def test_resend_verification_nonexistent_email_204(client: TestClient) -> None:
    """Must not reveal whether the email exists."""
    r = client.post(
        "/api/v1/auth/resend-verification",
        json={"email": "nobody@example.com"},
    )
    assert r.status_code == 204


def test_resend_verification_already_verified_204(
    client: TestClient, verified_user: dict
) -> None:
    """Already verified users shouldn't get another email."""
    r = client.post(
        "/api/v1/auth/resend-verification",
        json={"email": verified_user["email"]},
    )
    assert r.status_code == 204


# ── Forgot password ──────────────────────────────────────────────────────────


def test_forgot_password_returns_204(
    client: TestClient, verified_user: dict
) -> None:
    r = client.post(
        "/api/v1/auth/forgot-password",
        json={"email": verified_user["email"]},
    )
    assert r.status_code == 204


def test_forgot_password_nonexistent_email_204(client: TestClient) -> None:
    """Must not reveal whether the email exists."""
    r = client.post(
        "/api/v1/auth/forgot-password",
        json={"email": "ghost@example.com"},
    )
    assert r.status_code == 204


# ── Reset password ────────────────────────────────────────────────────────────


def test_reset_password_happy_path(
    client: TestClient, verified_user: dict, user_payload: dict
) -> None:
    """Create a reset token, use it, and login with new password."""
    import secrets
    from datetime import UTC, datetime, timedelta
    from uuid import UUID

    import anyio

    known_token = secrets.token_urlsafe(48)
    known_hash = _hash_token(known_token)

    async def _create_reset_token():
        override = client.app.dependency_overrides[get_db]
        async for db in override():
            await EmailTokenRepository(db).create(
                user_id=UUID(verified_user["id"]),
                token_hash=known_hash,
                token_type="reset_password",
                expires_at=datetime.now(UTC) + timedelta(hours=1),
            )
            break

    anyio.run(_create_reset_token)

    # Reset password
    r = client.post(
        "/api/v1/auth/reset-password",
        json={"token": known_token, "new_password": "brand_new_password_123"},
    )
    assert r.status_code == 204

    # Old password no longer works
    r = client.post(
        "/api/v1/auth/login",
        data={
            "username": user_payload["email"],
            "password": user_payload["password"],
        },
    )
    assert r.status_code == 401

    # New password works
    r = client.post(
        "/api/v1/auth/login",
        data={
            "username": user_payload["email"],
            "password": "brand_new_password_123",
        },
    )
    assert r.status_code == 200


def test_reset_password_invalid_token_400(client: TestClient) -> None:
    r = client.post(
        "/api/v1/auth/reset-password",
        json={
            "token": "a" * 30 + "_bogus_reset_token",
            "new_password": "doesntmatter123",
        },
    )
    assert r.status_code == 400


def test_reset_password_token_too_short_422(client: TestClient) -> None:
    r = client.post(
        "/api/v1/auth/reset-password",
        json={"token": "short", "new_password": "doesntmatter123"},
    )
    assert r.status_code == 422


def test_reset_password_weak_password_422(client: TestClient) -> None:
    r = client.post(
        "/api/v1/auth/reset-password",
        json={"token": "a" * 30 + "_some_valid_length", "new_password": "short"},
    )
    assert r.status_code == 422


def test_reset_password_revokes_existing_sessions(
    client: TestClient, auth_tokens: dict, user_payload: dict
) -> None:
    """After reset, old refresh tokens should be invalid."""
    import secrets
    from datetime import UTC, datetime, timedelta
    from uuid import UUID

    import anyio

    # Get user id from the /me endpoint
    me = client.get("/api/v1/auth/me", headers=_auth_header(auth_tokens))
    user_id = me.json()["id"]

    known_token = secrets.token_urlsafe(48)
    known_hash = _hash_token(known_token)

    async def _create_reset_token():
        override = client.app.dependency_overrides[get_db]
        async for db in override():
            await EmailTokenRepository(db).create(
                user_id=UUID(user_id),
                token_hash=known_hash,
                token_type="reset_password",
                expires_at=datetime.now(UTC) + timedelta(hours=1),
            )
            break

    anyio.run(_create_reset_token)

    # Reset password
    r = client.post(
        "/api/v1/auth/reset-password",
        json={"token": known_token, "new_password": "completely_new_pass"},
    )
    assert r.status_code == 204

    # Old refresh token should be revoked
    r = client.post(
        "/api/v1/auth/refresh",
        json={"refresh_token": auth_tokens["refresh_token"]},
    )
    assert r.status_code == 401
