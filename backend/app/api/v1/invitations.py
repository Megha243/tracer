"""Invitation API endpoints (v1)."""

from __future__ import annotations

from fastapi import APIRouter, Depends, Header, Query, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.core.deps import get_current_user
from app.models.user import User
from app.schemas.invitation import InvitationCreate, InvitationRead
from app.services.invitations import InvitationService

router = APIRouter(tags=["invitations"])


@router.post(
    "/projects/{project_id}/invitations",
    response_model=InvitationRead,
    status_code=status.HTTP_201_CREATED,
    summary="Invite a member to a project",
)
async def invite_member(
    project_id: int,
    body: InvitationCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
    origin: str | None = Header(default=None),
) -> InvitationRead:
    return await InvitationService(db).invite_member(
        project_id=project_id, email=body.email, current_user=current_user, origin=origin
    )


@router.get(
    "/projects/{project_id}/invitations",
    response_model=list[InvitationRead],
    summary="List pending invitations for a project",
)
async def list_pending_invitations(
    project_id: int,
    offset: int = Query(default=0, ge=0),
    limit: int = Query(default=20, ge=1, le=100),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> list[InvitationRead]:
    return await InvitationService(db).list_pending(
        project_id=project_id,
        current_user=current_user,
        offset=offset,
        limit=limit,
    )


@router.delete(
    "/projects/{project_id}/invitations/{invitation_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Revoke a pending invitation",
)
async def revoke_invitation(
    project_id: int,
    invitation_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> None:
    await InvitationService(db).revoke_invitation(
        project_id=project_id,
        invitation_id=invitation_id,
        current_user=current_user,
    )


@router.post(
    "/invitations/accept",
    response_model=InvitationRead,
    summary="Accept an invitation via token",
)
async def accept_invitation(
    token: str = Query(..., description="Invitation token from email link"),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> InvitationRead:
    return await InvitationService(db).accept_invitation(
        token=token, current_user=current_user
    )
