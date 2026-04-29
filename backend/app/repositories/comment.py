from __future__ import annotations

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.models.comment import Comment


class CommentRepository:
    def __init__(self, db: AsyncSession):
        self.db = db

    async def list_for_issue(
        self, *, issue_id: int, offset: int, limit: int
    ) -> list[Comment]:
        """Return only top-level comments — replies are loaded via selectinload."""
        result = await self.db.execute(
            select(Comment)
            .where(Comment.issue_id == issue_id, Comment.parent_id.is_(None))
            .options(selectinload(Comment.replies))
            .order_by(Comment.created_at.asc())
            .offset(offset)
            .limit(limit)
        )
        return list(result.scalars().all())

    async def get_by_id(self, comment_id: int) -> Comment | None:
        result = await self.db.execute(
            select(Comment)
            .where(Comment.id == comment_id)
            .options(selectinload(Comment.replies))
        )
        return result.scalar_one_or_none()

    async def create(self, *, comment: Comment) -> Comment:
        self.db.add(comment)
        await self.db.commit()
        await self.db.refresh(comment)
        return comment

    async def update(self, *, comment: Comment, body: str) -> Comment:
        comment.body = body
        await self.db.commit()
        await self.db.refresh(comment)
        return comment

    async def delete(self, *, comment: Comment) -> None:
        await self.db.delete(comment)
        await self.db.commit()

    async def update(self, *, comment: Comment) -> Comment:
        await self.db.commit()
        await self.db.refresh(comment)
        return comment
