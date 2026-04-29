from __future__ import annotations

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.comment import Comment


class CommentRepository:
    def __init__(self, db: AsyncSession):
        self.db = db

    async def create(self, *, comment: Comment) -> Comment:
        self.db.add(comment)
        await self.db.commit()
        await self.db.refresh(comment)
        return comment

    async def get_by_id(self, comment_id: int) -> Comment | None:
        result = await self.db.execute(select(Comment).where(Comment.id == comment_id))
        return result.scalar_one_or_none()

    async def list_for_issue(
        self, *, issue_id: int, offset: int = 0, limit: int = 100
    ) -> list[Comment]:
        stmt = (
            select(Comment)
            .where(Comment.issue_id == issue_id)
            .order_by(Comment.id.asc())
            .offset(offset)
            .limit(limit)
        )
        result = await self.db.execute(stmt)
        return list(result.scalars().all())

    async def delete(self, *, comment: Comment) -> None:
        await self.db.delete(comment)
        await self.db.commit()

    async def update(self, *, comment: Comment) -> Comment:
        await self.db.commit()
        await self.db.refresh(comment)
        return comment
