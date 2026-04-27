"""Authentication service — business logic for register/login/refresh/logout.

Keeps routes thin and repositories dumb; all rules (duplicate checks,
rotation, revocation) live here.
"""

from __future__ import annotations

import hashlib
from datetime import UTC, datetime
from uuid import UUID

from fastapi import HTTPException, status
from jose import JWTError
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.security import (
    create_access_token,
    create_refresh_token,
    decode_token,
    hash_password,
    verify_password,
)
from app.models.user import User
from app.repositories.refresh_token import RefreshTokenRepository
from app.repositories.user import UserRepository
from app.schemas.token import TokenPair
from app.schemas.user import UserCreate


def _hash_token(token: str) -> str:
    """SHA-256 hex digest used as the DB fingerprint of a refresh token."""
    return hashlib.sha256(token.encode("utf-8")).hexdigest()


class AuthService:
    """High-level auth operations composed from repositories + security utils."""

    def __init__(self, db: AsyncSession) -> None:
        self.db = db
        self.users = UserRepository(db)
        self.refresh_tokens = RefreshTokenRepository(db)

    # ---------- Registration ----------
    async def register(self, data: UserCreate) -> User:
        """Create a user if email and username are both free."""
        if await self.users.get_by_email(data.email):
            raise HTTPException(status.HTTP_400_BAD_REQUEST, "Email already registered")
        if await self.users.get_by_username(data.username):
            raise HTTPException(status.HTTP_400_BAD_REQUEST, "Username already taken")

        # Password is hashed here — the repo never sees plaintext
        return await self.users.create(
            email=data.email,
            username=data.username,
            hashed_password=hash_password(data.password),
        )

    # ---------- Credential check ----------
    async def authenticate(self, email: str, password: str) -> User:
        """Return the user iff credentials are valid."""
        user = await self.users.get_by_email(email)
        # Same error for missing user and wrong password — prevents enumeration
        if not user or not verify_password(password, user.hashed_password):
            raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Incorrect email or password")
        if not user.is_active:
            raise HTTPException(status.HTTP_403_FORBIDDEN, "Inactive user")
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
