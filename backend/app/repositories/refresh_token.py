"""Async data access for RefreshToken."""

from datetime import datetime
from uuid import UUID

from sqlalchemy import select, update
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.refresh_token import RefreshToken


class RefreshTokenRepository:
    """Async CRUD operations for the refresh_tokens table."""

    def __init__(self, db: AsyncSession) -> None:
        self.db = db

    async def create(
        self, *, user_id: UUID, token_hash: str, expires_at: datetime
    ) -> RefreshToken:
        """Persist a refresh-token record (hash only, never the JWT itself)."""
        rt = RefreshToken(user_id=user_id, token_hash=token_hash, expires_at=expires_at)
        self.db.add(rt)
        await self.db.commit()
        await self.db.refresh(rt)
        return rt

    async def get_by_hash(self, token_hash: str) -> RefreshToken | None:
        """Lookup used by /auth/refresh to prove the JWT was issued by us."""
        stmt = select(RefreshToken).where(RefreshToken.token_hash == token_hash)
        return (await self.db.execute(stmt)).scalar_one_or_none()

    async def revoke(self, token_hash: str) -> None:
        """Mark a token revoked (idempotent; no-op on unknown hashes)."""
        stmt = (
            update(RefreshToken)
            .where(RefreshToken.token_hash == token_hash)
            .values(revoked=True)
        )
        await self.db.execute(stmt)
        await self.db.commit()

    async def revoke_all_for_user(self, user_id: UUID) -> None:
        """Revoke every active refresh token for a user (e.g. 'log out all devices')."""
        stmt = (
            update(RefreshToken)
            .where(RefreshToken.user_id == user_id)
            .values(revoked=True)
        )
        await self.db.execute(stmt)
        await self.db.commit()
