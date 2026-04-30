"""Repository for ProjectInvitation."""

from __future__ import annotations

from datetime import UTC
from uuid import UUID

from sqlalchemy import select, update
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.invitation import InvitationStatus, ProjectInvitation


class InvitationRepository:
    def __init__(self, db: AsyncSession):
        self.db = db

    async def create(self, *, invitation: ProjectInvitation) -> ProjectInvitation:
        self.db.add(invitation)
        await self.db.commit()
        await self.db.refresh(invitation)
        return invitation

    async def get_by_token(self, token: str) -> ProjectInvitation | None:
        stmt = select(ProjectInvitation).where(ProjectInvitation.token == token)
        result = await self.db.execute(stmt)
        return result.scalar_one_or_none()

    async def get_by_id(self, invitation_id: int) -> ProjectInvitation | None:
        stmt = select(ProjectInvitation).where(ProjectInvitation.id == invitation_id)
        result = await self.db.execute(stmt)
        return result.scalar_one_or_none()

    async def list_pending_for_project(
        self, *, project_id: int, offset: int = 0, limit: int = 20
    ) -> list[ProjectInvitation]:
        stmt = (
            select(ProjectInvitation)
            .where(
                ProjectInvitation.project_id == project_id,
                ProjectInvitation.status == InvitationStatus.PENDING.value,
            )
            .order_by(ProjectInvitation.created_at.desc())
            .offset(offset)
            .limit(limit)
        )
        result = await self.db.execute(stmt)
        return list(result.scalars().all())

    async def has_pending_invitation(
        self, *, project_id: int, email: str
    ) -> bool:
        stmt = select(ProjectInvitation).where(
            ProjectInvitation.project_id == project_id,
            ProjectInvitation.invitee_email == email,
            ProjectInvitation.status == InvitationStatus.PENDING.value,
        )
        result = await self.db.execute(stmt)
        return result.scalar_one_or_none() is not None

    async def revoke(self, *, invitation_id: int) -> None:
        from sqlalchemy import func as sa_func

        stmt = (
            update(ProjectInvitation)
            .where(ProjectInvitation.id == invitation_id)
            .values(
                status=InvitationStatus.REVOKED.value,
                resolved_at=sa_func.now(),
            )
        )
        await self.db.execute(stmt)
        await self.db.commit()

    async def accept(self, *, invitation: ProjectInvitation, user_id: UUID) -> None:
        from datetime import datetime

        invitation.status = InvitationStatus.ACCEPTED.value
        invitation.invitee_id = user_id
        invitation.resolved_at = datetime.now(UTC)
        await self.db.commit()
        await self.db.refresh(invitation)
