from __future__ import annotations

from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.core.deps import get_current_user
from app.models.user import User
from app.repositories.issue import IssueRepository
from app.schemas.comment import CommentCreate, CommentRead, CommentUpdate
from app.services.comments import CommentService

router = APIRouter(prefix="/issues/{issue_id}/comments", tags=["comments"])


def _svc(db: AsyncSession = Depends(get_db)) -> CommentService:
    return CommentService(db)


@router.get("", response_model=list[CommentRead])
async def list_comments(
    issue_id: int,
    offset: int = Query(0, ge=0),
    limit: int = Query(20, ge=1, le=100),
    svc: CommentService = Depends(_svc),
):
    return await svc.list_for_issue(issue_id=issue_id, offset=offset, limit=limit)


@router.post("", response_model=CommentRead, status_code=status.HTTP_201_CREATED)
async def create_comment(
    issue_id: int,
    data: CommentCreate,
    svc: CommentService = Depends(_svc),
    current_user: User = Depends(get_current_user),
):
    return await svc.create_for_issue(
        issue_id=issue_id, data=data, current_user=current_user
    )


@router.patch(
    "/{comment_id}",
    response_model=CommentRead,
    summary="Edit a comment (author or project owner only)",
)
async def update_comment(
    issue_id: int,
    comment_id: int,
    data: CommentUpdate,
    db: AsyncSession = Depends(get_db),
    svc: CommentService = Depends(_svc),
    current_user: User = Depends(get_current_user),
):
    # Resolve project owner from the issue -> project relationship
    issue = await IssueRepository(db).get_by_id(issue_id)
    project_owner_id = issue.project.created_by if issue and issue.project else None

    return await svc.update(
        comment_id=comment_id,
        data=data,
        current_user=current_user,
        project_owner_id=project_owner_id,
    )


@router.delete(
    "/{comment_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Delete a comment (author or project owner only)",
)
async def delete_comment(
    issue_id: int,
    comment_id: int,
    db: AsyncSession = Depends(get_db),
    svc: CommentService = Depends(_svc),
    current_user: User = Depends(get_current_user),
):
    issue = await IssueRepository(db).get_by_id(issue_id)
    project_owner_id = issue.project.created_by if issue and issue.project else None

    await svc.delete(
        comment_id=comment_id,
        current_user=current_user,
        project_owner_id=project_owner_id,
    )
