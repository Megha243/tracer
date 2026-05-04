"""Invitation service — business logic for project invitations."""

from __future__ import annotations

import secrets

from fastapi import HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.models.invitation import InvitationStatus, ProjectInvitation
from app.models.user import User, UserRole
from app.repositories.invitation import InvitationRepository
from app.repositories.project import ProjectRepository
from app.repositories.user import UserRepository
from app.services.emailer import Emailer


class InvitationService:
    def __init__(self, db: AsyncSession):
        self.db = db
        self.repo = InvitationRepository(db)
        self.projects = ProjectRepository(db)
        self.users = UserRepository(db)
        self.emailer = Emailer()

    @staticmethod
    def _frontend_url(origin: str | None) -> str:
        """Validate Origin against allowed CORS origins to prevent link injection."""
        if origin:
            cleaned = origin.rstrip("/")
            allowed = {u.rstrip("/") for u in settings.BACKEND_CORS_ORIGINS}
            if cleaned in allowed:
                return cleaned
        return settings.FRONTEND_PUBLIC_URL.rstrip("/")

    async def invite_member(
        self, *, project_id: int, email: str, current_user: User, origin: str | None = None
    ) -> dict:
        """Send an invitation email to a user to join the project."""
        project = await self.projects.get_by_id(project_id)
        if project is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND, detail="Project not found"
            )

        # Only the project creator or an owner can invite
        if (
            UserRole(current_user.role) != UserRole.OWNER
            and project.created_by != current_user.id
        ):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Only the project creator or an owner can invite members",
            )

        # Check if user exists
        user = await self.users.get_by_email(email)
        if user is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="No user found with that email address",
            )

        # Check if already a member
        if await self.projects.is_member(project_id=project_id, user_id=user.id):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="User is already a member of this project",
            )

        # Check for existing pending invitation
        if await self.repo.has_pending_invitation(project_id=project_id, email=email):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="An invitation is already pending for this user",
            )

        # Create invitation with a secure token
        token = secrets.token_urlsafe(48)
        invitation = ProjectInvitation(
            token=token,
            project_id=project_id,
            invitee_email=email,
            invitee_id=user.id,
            invited_by=current_user.id,
            status=InvitationStatus.PENDING.value,
        )
        invitation = await self.repo.create(invitation=invitation)

        # Send invitation email
        base = self._frontend_url(origin)
        accept_url = f"{base}/invitations/accept?token={token}"
        await self.emailer.send(
            to_email=email,
            subject=f"You've been invited to join '{project.title}' on Tracer",
            text=(
                f"Hi,\n\n"
                f"{current_user.username} has invited you to join the project "
                f"'{project.title}' on Tracer.\n\n"
                f"Click the link below to accept the invitation:\n"
                f"{accept_url}\n\n"
                f"If you did not expect this invitation, you can safely ignore this email.\n\n"
                f"— The Tracer Team"
            ),
        )

        return self._to_read(invitation)

    async def accept_invitation(self, *, token: str, current_user: User) -> dict:
        """Accept a pending invitation and add the user to the project."""
        invitation = await self.repo.get_by_token(token)
        if invitation is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Invitation not found",
            )

        if invitation.status != InvitationStatus.PENDING.value:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Invitation has already been {invitation.status}",
            )

        # Verify the accepting user matches the invitee
        if invitation.invitee_email != current_user.email:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="This invitation was sent to a different email address",
            )

        # Check if already a member (e.g., added via another route)
        if await self.projects.is_member(
            project_id=invitation.project_id, user_id=current_user.id
        ):
            # Mark as accepted anyway
            await self.repo.accept(invitation=invitation, user_id=current_user.id)
            return self._to_read(invitation)

        # Add user to project
        await self.projects.add_member(
            project_id=invitation.project_id, user_id=current_user.id
        )
        await self.repo.accept(invitation=invitation, user_id=current_user.id)

        return self._to_read(invitation)

    async def revoke_invitation(
        self, *, project_id: int, invitation_id: int, current_user: User
    ) -> None:
        """Revoke a pending invitation."""
        project = await self.projects.get_by_id(project_id)
        if project is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND, detail="Project not found"
            )

        if (
            UserRole(current_user.role) != UserRole.OWNER
            and project.created_by != current_user.id
        ):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Only the project creator or an owner can revoke invitations",
            )

        invitation = await self.repo.get_by_id(invitation_id)
        if invitation is None or invitation.project_id != project_id:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Invitation not found",
            )

        if invitation.status != InvitationStatus.PENDING.value:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Only pending invitations can be revoked",
            )

        await self.repo.revoke(invitation_id=invitation_id)

    async def list_pending(
        self, *, project_id: int, current_user: User, offset: int = 0, limit: int = 20
    ) -> list[dict]:
        """List pending invitations for a project."""
        project = await self.projects.get_by_id(project_id)
        if project is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND, detail="Project not found"
            )

        # Only project creator, owner, or members can see pending invitations
        if UserRole(current_user.role) != UserRole.OWNER:
            is_member = await self.projects.is_member(
                project_id=project_id, user_id=current_user.id
            )
            if not is_member and project.created_by != current_user.id:
                raise HTTPException(
                    status_code=status.HTTP_403_FORBIDDEN,
                    detail="Not a member of this project",
                )

        invitations = await self.repo.list_pending_for_project(
            project_id=project_id, offset=offset, limit=limit
        )
        return [self._to_read(inv) for inv in invitations]

    def _to_read(self, invitation: ProjectInvitation) -> dict:
        from sqlalchemy import inspect as sa_inspect

        inviter_name = None
        project_title = None
        # Safely access relationships without triggering lazy loads
        state = sa_inspect(invitation)
        obj_dict = state.dict
        if "inviter" in obj_dict and obj_dict["inviter"] is not None:
            inviter_name = obj_dict["inviter"].username
        if "project" in obj_dict and obj_dict["project"] is not None:
            project_title = obj_dict["project"].title
        return {
            "id": invitation.id,
            "token": invitation.token,
            "project_id": invitation.project_id,
            "invitee_email": invitation.invitee_email,
            "invitee_id": invitation.invitee_id,
            "invited_by": invitation.invited_by,
            "inviter_name": inviter_name,
            "project_title": project_title,
            "status": invitation.status,
            "created_at": invitation.created_at,
            "resolved_at": invitation.resolved_at,
        }
