from __future__ import annotations

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import joinedload

from app.models.comment import Comment


class CommentRepository:
    def __init__(self, db: AsyncSession):
        self.db = db

    async def list_for_issue(
        self, *, issue_id: int, offset: int, limit: int
    ) -> list[Comment]:
        """Return all comments for an issue (flat list, ordered by creation time).

        The frontend builds the nested tree using parent_id.
        """
        result = await self.db.execute(
            select(Comment)
            .where(Comment.issue_id == issue_id)
            .options(joinedload(Comment.author))
            .order_by(Comment.created_at.asc())
            .offset(offset)
            .limit(limit)
        )
        return list(result.unique().scalars().all())

    async def get_by_id(self, comment_id: int) -> Comment | None:
        result = await self.db.execute(
            select(Comment)
            .where(Comment.id == comment_id)
            .options(joinedload(Comment.author))
        )
        return result.unique().scalar_one_or_none()

    async def create(self, *, comment: Comment) -> Comment:
        self.db.add(comment)
        await self.db.commit()
        await self.db.refresh(comment, attribute_names=["author"])
        return comment

    async def update(self, *, comment: Comment, body: str) -> Comment:
        comment.body = body
        await self.db.commit()
        await self.db.refresh(comment, attribute_names=["author"])
        return comment

    async def delete(self, *, comment: Comment) -> None:
        await self.db.delete(comment)
        await self.db.commit()
