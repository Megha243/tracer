from __future__ import annotations

from fastapi import HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.comment import Comment
from app.models.user import User, UserRole
from app.repositories.comment import CommentRepository
from app.repositories.issue import IssueRepository
from app.schemas.comment import CommentCreate, CommentUpdate


class CommentService:
    def __init__(self, db: AsyncSession):
        self.db = db
        self.comments = CommentRepository(db)
        self.issues = IssueRepository(db)

    async def list_for_issue(self, *, issue_id: int, offset: int, limit: int) -> list[Comment]:
        issue = await self.issues.get_by_id(issue_id)
        if issue is None:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Issue not found")
        return await self.comments.list_for_issue(issue_id=issue_id, offset=offset, limit=limit)

    async def create_for_issue(
        self, *, issue_id: int, data: CommentCreate, current_user: User
    ) -> Comment:
        issue = await self.issues.get_by_id(issue_id)
        if issue is None:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Issue not found")

        comment = Comment(body=data.body, issue_id=issue_id, author_id=current_user.id)
        return await self.comments.create(comment=comment)

    async def update(
        self, *, issue_id: int, comment_id: int, data: CommentUpdate, current_user: User
    ) -> Comment:
        comment = await self._get_comment(issue_id=issue_id, comment_id=comment_id)
        if (
            UserRole(current_user.role) != UserRole.OWNER
            and comment.author_id != current_user.id
        ):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Only the comment author or an owner can update this comment",
            )
        comment.body = data.body
        return await self.comments.update(comment=comment)

    async def delete(
        self, *, issue_id: int, comment_id: int, current_user: User
    ) -> None:
        comment = await self._get_comment(issue_id=issue_id, comment_id=comment_id)
        if (
            UserRole(current_user.role) != UserRole.OWNER
            and comment.author_id != current_user.id
        ):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Only the comment author or an owner can delete this comment",
            )
        await self.comments.delete(comment=comment)

    async def _get_comment(self, *, issue_id: int, comment_id: int) -> Comment:
        issue = await self.issues.get_by_id(issue_id)
        if issue is None:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Issue not found")
        comment = await self.comments.get_by_id(comment_id)
        if comment is None or comment.issue_id != issue_id:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Comment not found")
        return comment
