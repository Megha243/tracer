"""Authentication service — business logic for register/login/refresh/logout.

Keeps routes thin and repositories dumb; all rules (duplicate checks,
rotation, revocation) live here.
"""

from __future__ import annotations

import hashlib
import secrets
from datetime import UTC, datetime, timedelta
from uuid import UUID

from fastapi import HTTPException, status
from jose import JWTError
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.core.security import (
    create_access_token,
    create_refresh_token,
    decode_token,
    hash_password,
    verify_password,
)
from app.models.email_token import EmailTokenType
from app.models.user import User
from app.repositories.email_token import EmailTokenRepository
from app.repositories.refresh_token import RefreshTokenRepository
from app.repositories.user import UserRepository
from app.schemas.token import TokenPair
from app.schemas.user import UserCreate
from app.services.emailer import Emailer


class ProfileService:
    """Profile update operations."""

    def __init__(self, db: AsyncSession) -> None:
        self.db = db
        self.users = UserRepository(db)
        self.refresh_tokens = RefreshTokenRepository(db)

    async def update_profile(self, user: User, *, username: str | None = None) -> User:
        """Update profile fields. Raises 400 on conflicts."""
        if username is not None and username != user.username:
            existing = await self.users.get_by_username(username)
            if existing and existing.id != user.id:
                raise HTTPException(status.HTTP_400_BAD_REQUEST, "Username already taken")
            user.username = username
        return await self.users.update(user=user)

    async def change_password(
        self, user: User, *, current_password: str, new_password: str
    ) -> None:
        """Change password after verifying the current one. Revokes all sessions."""
        if not verify_password(current_password, user.hashed_password):
            raise HTTPException(status.HTTP_400_BAD_REQUEST, "Current password is incorrect")
        user.hashed_password = hash_password(new_password)
        await self.users.update(user=user)
        await self.refresh_tokens.revoke_all_for_user(user.id)


def _hash_token(token: str) -> str:
    """SHA-256 hex digest used as the DB fingerprint of a refresh token."""
    return hashlib.sha256(token.encode("utf-8")).hexdigest()


class AuthService:
    """High-level auth operations composed from repositories + security utils."""

    def __init__(self, db: AsyncSession) -> None:
        self.db = db
        self.users = UserRepository(db)
        self.refresh_tokens = RefreshTokenRepository(db)
        self.email_tokens = EmailTokenRepository(db)
        self.emailer = Emailer()

    @staticmethod
    def _frontend_url(origin: str | None) -> str:
        """Return the frontend base URL to use in email links.

        Validates the Origin header against BACKEND_CORS_ORIGINS to prevent
        an attacker from injecting a malicious domain into email links.
        Falls back to the configured FRONTEND_PUBLIC_URL.
        """
        if origin:
            cleaned = origin.rstrip("/")
            allowed = {u.rstrip("/") for u in settings.BACKEND_CORS_ORIGINS}
            if cleaned in allowed:
                return cleaned
        return settings.FRONTEND_PUBLIC_URL.rstrip("/")

    # ---------- Registration ----------
    async def register(self, data: UserCreate, *, origin: str | None = None) -> User:
        """Create a user if email and username are both free."""
        if await self.users.get_by_email(data.email):
            raise HTTPException(status.HTTP_400_BAD_REQUEST, "Email already registered")
        if await self.users.get_by_username(data.username):
            raise HTTPException(status.HTTP_400_BAD_REQUEST, "Username already taken")

        # Password is hashed here — the repo never sees plaintext
        user = await self.users.create(
            email=data.email,
            username=data.username,
            hashed_password=hash_password(data.password),
        )

        # Send verification email (best effort). User starts unverified.
        await self.send_verification_email(user, origin=origin)
        return user

    async def send_verification_email(self, user: User, *, origin: str | None = None) -> None:
        token = secrets.token_urlsafe(48)
        token_hash = _hash_token(token)
        expires_at = datetime.now(UTC) + timedelta(hours=24)
        await self.email_tokens.create(
            user_id=user.id,
            token_hash=token_hash,
            token_type=EmailTokenType.VERIFY_EMAIL.value,
            expires_at=expires_at,
        )

        base = self._frontend_url(origin)
        link = f"{base}/verify-email?token={token}"
        body = (
            "Welcome to Tracer!\n\n"
            "Verify your email by opening this link:\n"
            f"{link}\n\n"
            "If you didn't create this account, you can ignore this email.\n"
        )
        await self.emailer.send(
            to_email=user.email,
            subject="Verify your Tracer email",
            text=body,
        )

    async def verify_email(self, token: str) -> TokenPair:
        """Verify email and auto-login by returning a token pair."""
        token_hash = _hash_token(token)
        row = await self.email_tokens.get_valid(
            token_hash=token_hash,
            token_type=EmailTokenType.VERIFY_EMAIL.value,
        )
        if row is None:
            raise HTTPException(status.HTTP_400_BAD_REQUEST, "Invalid or expired token")

        user = await self.users.get_by_id(row.user_id)
        if user is None:
            raise HTTPException(status.HTTP_400_BAD_REQUEST, "Invalid token")

        user.is_verified = True
        await self.users.update(user=user)
        await self.email_tokens.mark_used(token_hash=token_hash)

        # Auto-login: issue a token pair so the user lands authenticated
        return await self._issue_token_pair(user)

    async def resend_verification_email(self, email: str, *, origin: str | None = None) -> None:
        """Resend the verification email. Always 204 to prevent user enumeration."""
        user = await self.users.get_by_email(email)
        if user is None or user.is_verified:
            return
        await self.send_verification_email(user, origin=origin)

    async def forgot_password(self, email: str, *, origin: str | None = None) -> None:
        # Always return 204 to avoid leaking whether the user exists.
        user = await self.users.get_by_email(email)
        if user is None:
            return

        token = secrets.token_urlsafe(48)
        token_hash = _hash_token(token)
        expires_at = datetime.now(UTC) + timedelta(hours=1)
        await self.email_tokens.create(
            user_id=user.id,
            token_hash=token_hash,
            token_type=EmailTokenType.RESET_PASSWORD.value,
            expires_at=expires_at,
        )

        base = self._frontend_url(origin)
        link = f"{base}/reset-password?token={token}"
        body = (
            "We received a request to reset your Tracer password.\n\n"
            "Reset your password using this link:\n"
            f"{link}\n\n"
            "If you didn't request this, you can ignore this email.\n"
        )
        await self.emailer.send(
            to_email=user.email,
            subject="Reset your Tracer password",
            text=body,
        )

    async def reset_password(self, *, token: str, new_password: str) -> None:
        token_hash = _hash_token(token)
        row = await self.email_tokens.get_valid(
            token_hash=token_hash,
            token_type=EmailTokenType.RESET_PASSWORD.value,
        )
        if row is None:
            raise HTTPException(status.HTTP_400_BAD_REQUEST, "Invalid or expired token")

        user = await self.users.get_by_id(row.user_id)
        if user is None:
            raise HTTPException(status.HTTP_400_BAD_REQUEST, "Invalid token")
        if not user.is_active:
            raise HTTPException(status.HTTP_403_FORBIDDEN, "Inactive user")
        if not user.is_verified:
            raise HTTPException(status.HTTP_403_FORBIDDEN, "Email not verified")

        user.hashed_password = hash_password(new_password)
        await self.users.update(user=user)
        await self.email_tokens.mark_used(token_hash=token_hash)
        # Kill all sessions after password change
        await self.refresh_tokens.revoke_all_for_user(user.id)

    # ---------- Credential check ----------
    async def authenticate(self, email: str, password: str) -> User:
        """Return the user iff credentials are valid."""
        user = await self.users.get_by_email(email)
        # Same error for missing user and wrong password — prevents enumeration
        if not user or not verify_password(password, user.hashed_password):
            raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Incorrect email or password")
        if not user.is_active:
            raise HTTPException(status.HTTP_403_FORBIDDEN, "Inactive user")
        if not user.is_verified:
            raise HTTPException(status.HTTP_403_FORBIDDEN, "Email not verified")
        return user

    # ---------- Login ----------
    async def login(self, email: str, password: str) -> TokenPair:
        """Authenticate and return a fresh access/refresh pair."""
        user = await self.authenticate(email, password)
        return await self._issue_token_pair(user)

    # ---------- Refresh (with rotation) ----------
    async def refresh(self, refresh_token: str) -> TokenPair:
        """Rotate a valid refresh token into a new pair."""
        try:
            payload = decode_token(refresh_token, token_type="refresh")
        except JWTError as err:
            # Chain the original JWT error so tracebacks retain the cause
            raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Invalid refresh token") from err

        token_hash = _hash_token(refresh_token)
        db_token = await self.refresh_tokens.get_by_hash(token_hash)

        # SQLite strips tzinfo; treat naive values as UTC (which is what we stored)
        exp = None
        if db_token is not None:
            exp = db_token.expires_at
            if exp.tzinfo is None:
                exp = exp.replace(tzinfo=UTC)

        # DB is the source of truth for revocation
        if (
            db_token is None or db_token.revoked or exp < datetime.now(UTC)  # type: ignore[operator]
        ):
            raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Refresh token invalid or expired")

        # Rotation: burn the old token the instant it is used
        await self.refresh_tokens.revoke(token_hash)

        user = await self.users.get_by_id(UUID(payload["sub"]))
        if user is None or not user.is_active:
            raise HTTPException(status.HTTP_401_UNAUTHORIZED, "User no longer valid")

        return await self._issue_token_pair(user)

    # ---------- Logout ----------
    async def logout(self, refresh_token: str) -> None:
        """Revoke the supplied refresh token (silent no-op if unknown)."""
        await self.refresh_tokens.revoke(_hash_token(refresh_token))

    # ---------- Helpers ----------
    async def _issue_token_pair(self, user: User) -> TokenPair:
        """Mint access+refresh and persist the refresh-token hash."""
        access, _, _ = create_access_token(str(user.id))
        refresh, _, expires_at = create_refresh_token(str(user.id))
        await self.refresh_tokens.create(
            user_id=user.id,
            token_hash=_hash_token(refresh),
            expires_at=expires_at,
        )
        return TokenPair(access_token=access, refresh_token=refresh)
