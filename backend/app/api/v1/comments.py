from __future__ import annotations

from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.core.deps import get_current_user
from app.models.user import User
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


@router.patch("/{comment_id}", response_model=CommentRead)
async def update_comment(
    issue_id: int,
    comment_id: int,
    data: CommentUpdate,
    svc: CommentService = Depends(_svc),
    current_user: User = Depends(get_current_user),
):
    return await svc.update(comment_id=comment_id, data=data, current_user=current_user)


@router.delete("/{comment_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_comment(
    issue_id: int,
    comment_id: int,
    svc: CommentService = Depends(_svc),
    current_user: User = Depends(get_current_user),
):
    await svc.delete(comment_id=comment_id, current_user=current_user)
