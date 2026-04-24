"""
Async data-access layer for the ``RefreshToken`` model.

All refresh-token lifecycle state (create / lookup / revoke) lives here.
The *auth service* calls these methods; it never writes raw SQL itself.
"""

from datetime import datetime
from uuid import UUID

from sqlalchemy import select, update
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.refresh_token import RefreshToken


class RefreshTokenRepository:
    """Async CRUD operations for the ``refresh_tokens`` table."""

    def __init__(self, db: AsyncSession) -> None:
        self.db = db

    # ----- Create -------------------------------------------------------

    async def create(
        self,
        *,
        user_id: UUID,
        token_hash: str,
        expires_at: datetime,
    ) -> RefreshToken:
        """Insert a new refresh-token record.

        ``token_hash`` is the SHA-256 hex digest of the JWT string; we
        never persist the JWT itself so a DB dump is not a valid-token dump.
        """
        rt = RefreshToken(user_id=user_id, token_hash=token_hash, expires_at=expires_at)
        self.db.add(rt)
        await self.db.commit()
        await self.db.refresh(rt)
        return rt

    # ----- Read ---------------------------------------------------------

    async def get_by_hash(self, token_hash: str) -> RefreshToken | None:
        """Look up a token by its hash. ``None`` if not found.

        Used by ``/auth/refresh`` to prove the presented JWT was actually
        issued by us and has not been revoked.
        """
        stmt = select(RefreshToken).where(RefreshToken.token_hash == token_hash)
        return (await self.db.execute(stmt)).scalar_one_or_none()

    # ----- Revoke -------------------------------------------------------

    async def revoke(self, token_hash: str) -> None:
        """Mark a single token as revoked (idempotent).

        Called during token rotation (on refresh) and on explicit logout.
        A non-existent hash is a silent no-op — we don't leak whether
        the token existed.
        """
        stmt = (
            update(RefreshToken)
            .where(RefreshToken.token_hash == token_hash)
            .values(revoked=True)
        )
        await self.db.execute(stmt)
        await self.db.commit()

    async def revoke_all_for_user(self, user_id: UUID) -> None:
        """Revoke every active refresh token belonging to ``user_id``.

        Useful for a future "log out all sessions" feature or as a
        response to a compromised-account alert.
        """
        stmt = (
            update(RefreshToken)
            .where(RefreshToken.user_id == user_id)
            .values(revoked=True)
        )
        await self.db.execute(stmt)
        await self.db.commit()
