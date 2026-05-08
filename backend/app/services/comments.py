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

    # ── private helpers ──────────────────────────────────────────────────────

    async def _get_issue_or_404(self, issue_id: int):
        issue = await self.issues.get_by_id(issue_id)
        if issue is None:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Issue not found")
        return issue

    async def _get_comment_or_404(self, comment_id: int) -> Comment:
        comment = await self.comments.get_by_id(comment_id)
        if comment is None:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Comment not found")
        return comment

    def _assert_can_modify(
        self,
        comment: Comment,
        current_user: User,
        project_owner_id: UUID | None = None,
    ) -> None:
        """Only the comment author or the project owner may mutate a comment."""
        is_author = comment.author_id == current_user.id
        is_project_owner = project_owner_id is not None and project_owner_id == current_user.id
        if not is_author and not is_project_owner:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Only the comment author or project owner can modify this comment",
            )

    # ── public interface ─────────────────────────────────────────────────────

    async def list_for_issue(
        self, *, issue_id: int, offset: int, limit: int
    ) -> list[Comment]:
        await self._get_issue_or_404(issue_id)
        return await self.comments.list_for_issue(
            issue_id=issue_id, offset=offset, limit=limit
        )

    async def create_for_issue(
        self, *, issue_id: int, data: CommentCreate, current_user: User
    ) -> Comment:
        await self._get_issue_or_404(issue_id)

        # Validate parent belongs to the same issue (prevents cross-issue reply injection)
        if data.parent_id is not None:
            parent = await self._get_comment_or_404(data.parent_id)
            if parent.issue_id != issue_id:
                raise HTTPException(
                    status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                    detail="Parent comment does not belong to this issue",
                )

        comment = Comment(
            body=data.body,
            issue_id=issue_id,
            author_id=current_user.id,
            parent_id=data.parent_id,
        )
        return await self.comments.create(comment=comment)

    async def update(
        self,
        *,
        comment_id: int,
        data: CommentUpdate,
        current_user: User,
        project_owner_id: UUID | None = None,
    ) -> Comment:
        comment = await self._get_comment_or_404(comment_id)
        self._assert_can_modify(comment, current_user, project_owner_id)
        return await self.comments.update(comment=comment, body=data.body)

    async def delete(
        self,
        *,
        comment_id: int,
        current_user: User,
        project_owner_id: UUID | None = None,
    ) -> None:
        comment = await self._get_comment_or_404(comment_id)
        self._assert_can_modify(comment, current_user, project_owner_id)
        # Cascade delete handles all child replies via DB constraint
        await self.comments.delete(comment=comment)
