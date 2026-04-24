"""
Authentication service — the business-logic layer for auth flows.

Responsibilities
----------------
- ``register``:      validate uniqueness, hash password, create user.
- ``authenticate``:  verify credentials without leaking which half failed.
- ``login``:         authenticate + issue access/refresh token pair.
- ``refresh``:       rotate a valid refresh token into a fresh pair.
- ``logout``:        revoke the presented refresh token.

Why keep this outside routes?
- Routes stay tiny and testable (just parse & return).
- Business rules (duplicate checks, rotation) have a single home.
- Non-HTTP callers (CLI scripts, tests) can reuse the same logic.
"""

from __future__ import annotations

import hashlib
from datetime import datetime, timezone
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
    """Return the SHA-256 hex digest of a JWT string.

    We persist this digest instead of the raw token so a leaked database
    cannot be replayed as active sessions.
    """
    return hashlib.sha256(token.encode("utf-8")).hexdigest()


class AuthService:
    """High-level auth operations composed from repositories + security utils."""

    def __init__(self, db: AsyncSession) -> None:
        """Wire up the per-request session into both repositories."""
        self.db = db
        self.users = UserRepository(db)
        self.refresh_tokens = RefreshTokenRepository(db)

    # ------------------------------------------------------------------
    # Registration
    # ------------------------------------------------------------------
    async def register(self, data: UserCreate) -> User:
        """Create a new user if email and username are both free.

        Raises
        ------
        HTTPException 400
            If either the email or the username is already taken.
        """
        # Fail fast with clear messages; keeps DB constraints as a safety net.
        if await self.users.get_by_email(data.email):
            raise HTTPException(status.HTTP_400_BAD_REQUEST, "Email already registered")
        if await self.users.get_by_username(data.username):
            raise HTTPException(status.HTTP_400_BAD_REQUEST, "Username already taken")

        # Password is hashed here — the repo never sees plaintext.
        return await self.users.create(
            email=data.email,
            username=data.username,
            hashed_password=hash_password(data.password),
        )

    # ------------------------------------------------------------------
    # Authentication (credential check only — no token issued)
    # ------------------------------------------------------------------
    async def authenticate(self, email: str, password: str) -> User:
        """Return the user iff credentials are valid.

        The same error message is used for "no such user" and "bad password"
        to prevent attackers from enumerating registered emails.
        """
        user = await self.users.get_by_email(email)
        if not user or not verify_password(password, user.hashed_password):
            raise HTTPException(
                status.HTTP_401_UNAUTHORIZED,
                "Incorrect email or password",
            )
        if not user.is_active:
            raise HTTPException(status.HTTP_403_FORBIDDEN, "Inactive user")
        return user

    # ------------------------------------------------------------------
    # Login — authenticate + issue tokens
    # ------------------------------------------------------------------
    async def login(self, email: str, password: str) -> TokenPair:
        """Authenticate the user and hand back a fresh access/refresh pair."""
        user = await self.authenticate(email, password)
        return await self._issue_token_pair(user)

    # ------------------------------------------------------------------
    # Refresh — rotate an existing refresh token into a new pair
    # ------------------------------------------------------------------
    async def refresh(self, refresh_token: str) -> TokenPair:
        """Validate + rotate a refresh token.

        Steps:
        1. Decode & signature-check the JWT (must have ``type='refresh'``).
        2. Look its hash up in the DB — it must exist, be un-revoked, and
           be un-expired. (DB check catches rotation reuse.)
        3. Revoke the old token immediately so it cannot be used twice.
        4. Load the user and make sure they are still active.
        5. Issue and return a brand-new access+refresh pair.
        """
        try:
            payload = decode_token(refresh_token, token_type="refresh")
        except JWTError:
            raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Invalid refresh token")

        token_hash = _hash_token(refresh_token)
        db_token = await self.refresh_tokens.get_by_hash(token_hash)

        # Normalise expiry to aware-UTC: SQLite stores DATETIME without tz info
        # so values come back naive. We assume stored values are UTC (set by us).
        if db_token is not None:
            exp = db_token.expires_at
            if exp.tzinfo is None:
                exp = exp.replace(tzinfo=timezone.utc)
        else:
            exp = None

        # The DB is the source of truth for revocation status.
        if (
            db_token is None or db_token.revoked or exp < datetime.now(timezone.utc)  # type: ignore[operator]
        ):
            raise HTTPException(
                status.HTTP_401_UNAUTHORIZED,
                "Refresh token invalid or expired",
            )

        # Rotation: old token is burned the moment it is used.
        await self.refresh_tokens.revoke(token_hash)

        user = await self.users.get_by_id(UUID(payload["sub"]))
        if user is None or not user.is_active:
            raise HTTPException(status.HTTP_401_UNAUTHORIZED, "User no longer valid")

        return await self._issue_token_pair(user)

    # ------------------------------------------------------------------
    # Logout — explicit revocation of a refresh token
    # ------------------------------------------------------------------
    async def logout(self, refresh_token: str) -> None:
        """Revoke the given refresh token. Unknown tokens are a silent no-op."""
        await self.refresh_tokens.revoke(_hash_token(refresh_token))

    # ------------------------------------------------------------------
    # Internal helper
    # ------------------------------------------------------------------
    async def _issue_token_pair(self, user: User) -> TokenPair:
        """Mint an access+refresh pair and persist the refresh-token hash."""
        access, _, _ = create_access_token(str(user.id))
        refresh, _, expires_at = create_refresh_token(str(user.id))

        # Persist only the HASH of the refresh token.
        await self.refresh_tokens.create(
            user_id=user.id,
            token_hash=_hash_token(refresh),
            expires_at=expires_at,
        )
        return TokenPair(access_token=access, refresh_token=refresh)
