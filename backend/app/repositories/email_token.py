from __future__ import annotations

from datetime import UTC, datetime
from uuid import UUID

from sqlalchemy import select, update
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.email_token import EmailToken


class EmailTokenRepository:
    def __init__(self, db: AsyncSession) -> None:
        self.db = db

    async def create(
        self,
        *,
        user_id: UUID,
        token_hash: str,
        token_type: str,
        expires_at: datetime,
    ) -> EmailToken:
        row = EmailToken(
            user_id=user_id,
            token_hash=token_hash,
            token_type=token_type,
            expires_at=expires_at,
            used=False,
        )
        self.db.add(row)
        await self.db.commit()
        await self.db.refresh(row)
        return row

    async def get_valid(self, *, token_hash: str, token_type: str) -> EmailToken | None:
        stmt = select(EmailToken).where(
            EmailToken.token_hash == token_hash,
            EmailToken.token_type == token_type,
            EmailToken.used.is_(False),
        )
        result = await self.db.execute(stmt)
        row = result.scalar_one_or_none()
        if row is None:
            return None

        exp = row.expires_at
        if exp.tzinfo is None:
            exp = exp.replace(tzinfo=UTC)

        if exp < datetime.now(UTC):
            return None
        return row

    async def mark_used(self, *, token_hash: str) -> None:
        stmt = update(EmailToken).where(EmailToken.token_hash == token_hash).values(used=True)
        await self.db.execute(stmt)
        await self.db.commit()
