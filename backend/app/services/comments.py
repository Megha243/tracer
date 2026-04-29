from __future__ import annotations

from uuid import UUID

from fastapi import HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.comment import Comment
from app.models.user import User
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

        # Validate parent exists and belongs to the same issue
        if data.parent_id is not None:
            parent = await self.comments.get_by_id(data.parent_id)
            if parent is None or parent.issue_id != issue_id:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="Parent comment not found or belongs to a different issue",
                )

        comment = Comment(
            body=data.body,
            issue_id=issue_id,
            author_id=current_user.id,
            parent_id=data.parent_id,
        )
        return await self.comments.create(comment=comment)

    async def update_comment(
        self,
        *,
        comment_id: int,
        data: CommentUpdate,
        current_user: User,
        project_owner_id: UUID | None = None,
    ) -> Comment:
        comment = await self.comments.get_by_id(comment_id)
        if comment is None:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Comment not found")

        is_author = comment.author_id == current_user.id
        is_project_owner = project_owner_id is not None and project_owner_id == current_user.id
        if not is_author and not is_project_owner:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Only the comment author or project owner can edit this comment",
            )

        comment.body = data.body
        return await self.comments.update(comment=comment)

    async def delete_comment(
        self,
        *,
        comment_id: int,
        current_user: User,
        project_owner_id: UUID | None = None,
    ) -> None:
        comment = await self.comments.get_by_id(comment_id)
        if comment is None:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Comment not found")

        is_author = comment.author_id == current_user.id
        is_project_owner = project_owner_id is not None and project_owner_id == current_user.id
        if not is_author and not is_project_owner:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Only the comment author or project owner can delete this comment",
            )

        await self.comments.delete(comment=comment)
