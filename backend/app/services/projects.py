"""Project service — business logic for projects and membership."""

from __future__ import annotations

from uuid import UUID

from fastapi import HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.project import Project
from app.models.user import User, UserRole
from app.repositories.project import ProjectRepository
from app.repositories.user import UserRepository
from app.schemas.project import ProjectCreate, ProjectRead, ProjectUpdate
from app.services.invitations import InvitationService


class ProjectService:
    def __init__(self, db: AsyncSession):
        self.db = db
        self.repo = ProjectRepository(db)
        self.users = UserRepository(db)

    async def create(
        self, *, data: ProjectCreate, current_user: User, origin: str | None = None
    ) -> ProjectRead:
        project = Project(
            title=data.title,
            description=data.description,
            created_by=current_user.id,
        )
        project = await self.repo.create(project=project)

        # Add creator as a member automatically
        await self.repo.add_member(project_id=project.id, user_id=current_user.id)

        # Send invitations to specified emails (not direct membership)
        if data.member_emails:
            invitation_svc = InvitationService(self.db)
            for email in data.member_emails:
                user = await self.users.get_by_email(email)
                if user and user.id != current_user.id:
                    try:
                        await invitation_svc.invite_member(
                            project_id=project.id,
                            email=email,
                            current_user=current_user,
                            origin=origin,
                        )
                    except HTTPException:
                        # Skip if invitation fails (already member, pending, etc.)
                        pass

        # Re-fetch with a fresh query to get full member list
        project = await self.repo.get_by_id(project.id)
        return await self._to_read(project, pinned_ids=set())

    async def get(self, *, project_id: int, current_user: User) -> ProjectRead:
        project = await self._get_and_authorize(project_id, current_user)
        is_pinned = await self.repo.is_pinned(
            user_id=current_user.id, project_id=project_id
        )
        return await self._to_read(project, pinned_ids={project_id} if is_pinned else set())

    async def list(
        self, *, current_user: User, offset: int = 0, limit: int = 20
    ) -> list[ProjectRead]:
        projects = await self.repo.list_for_user(
            user_id=current_user.id, offset=offset, limit=limit
        )
        pinned_ids = await self.repo.get_pinned_ids(user_id=current_user.id)
        results = [await self._to_read(p, pinned_ids) for p in projects]
        # Sort: pinned first, then by id desc (original order)
        results.sort(key=lambda r: (not r.is_pinned, -r.id))
        return results

    async def update(
        self, *, project_id: int, data: ProjectUpdate, current_user: User
    ) -> ProjectRead:
        project = await self._get_and_authorize(project_id, current_user)
        if (
            UserRole(current_user.role) != UserRole.OWNER
            and project.created_by != current_user.id
        ):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Only the project creator or an owner can update this project",
            )
        if data.title is not None:
            project.title = data.title
        if data.description is not None:
            project.description = data.description
        project = await self.repo.update(project=project)
        is_pinned = await self.repo.is_pinned(
            user_id=current_user.id, project_id=project_id
        )
        return await self._to_read(project, pinned_ids={project_id} if is_pinned else set())

    async def delete(self, *, project_id: int, current_user: User) -> None:
        project = await self._get_and_authorize(project_id, current_user)
        if (
            UserRole(current_user.role) != UserRole.OWNER
            and project.created_by != current_user.id
        ):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Only the project creator or an owner can delete this project",
            )
        await self.repo.delete(project=project)

    async def add_member(
        self, *, project_id: int, email: str, current_user: User
    ) -> None:
        project = await self._get_and_authorize(project_id, current_user)
        if (
            UserRole(current_user.role) != UserRole.OWNER
            and project.created_by != current_user.id
        ):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Only the project creator or an owner can add members",
            )
        user = await self.users.get_by_email(email)
        if user is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="User not found",
            )
        if await self.repo.is_member(project_id=project_id, user_id=user.id):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="User is already a member",
            )
        await self.repo.add_member(project_id=project_id, user_id=user.id)

    async def list_members(
        self,
        *,
        project_id: int,
        current_user: User,
        offset: int = 0,
        limit: int = 20,
    ) -> list:
        project = await self._get_and_authorize(project_id, current_user)
        members = await self.repo.list_members(
            project_id=project_id, offset=offset, limit=limit
        )
        # Batch-fetch all users in one query to avoid N+1
        user_ids = [m.user_id for m in members]
        if project.created_by not in user_ids:
            user_ids.append(project.created_by)
        users_map = await self.users.get_by_ids(user_ids)

        result = []
        owner_found = False
        for m in members:
            user = users_map.get(m.user_id)
            is_owner = m.user_id == project.created_by
            if is_owner:
                owner_found = True
            result.append(
                {
                    "user_id": m.user_id,
                    "username": user.username if user else None,
                    "added_at": m.added_at,
                    "is_owner": is_owner,
                }
            )
        # Ensure the owner always appears even if not in project_members
        if not owner_found and offset == 0:
            owner = users_map.get(project.created_by)
            result.insert(0, {
                "user_id": project.created_by,
                "username": owner.username if owner else None,
                "added_at": project.created_at,
                "is_owner": True,
            })
        return result

    async def remove_member(
        self, *, project_id: int, user_id: UUID, current_user: User
    ) -> None:
        project = await self._get_and_authorize(project_id, current_user)
        if (
            UserRole(current_user.role) != UserRole.OWNER
            and project.created_by != current_user.id
        ):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Only the project creator or an owner can remove members",
            )
        # Prevent the project creator from removing themselves
        if user_id == project.created_by:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="The project owner cannot be removed from the project",
            )
        await self.repo.remove_member(project_id=project_id, user_id=user_id)

    async def pin(self, *, project_id: int, current_user: User) -> None:
        """Pin a project for the current user."""
        await self._get_and_authorize(project_id, current_user)
        if await self.repo.is_pinned(user_id=current_user.id, project_id=project_id):
            return  # already pinned — idempotent
        await self.repo.pin(user_id=current_user.id, project_id=project_id)

    async def unpin(self, *, project_id: int, current_user: User) -> None:
        """Unpin a project for the current user."""
        await self._get_and_authorize(project_id, current_user)
        await self.repo.unpin(user_id=current_user.id, project_id=project_id)

    # ---- helpers ----

    async def _get_and_authorize(self, project_id: int, current_user: User) -> Project:
        project = await self.repo.get_by_id(project_id)
        if project is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Project not found",
            )
        # Owners can access any project
        if UserRole(current_user.role) == UserRole.OWNER:
            return project
        # Check if user is creator or member
        is_creator = project.created_by == current_user.id
        is_member = await self.repo.is_member(
            project_id=project_id, user_id=current_user.id
        )
        if not is_creator and not is_member:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Not a member of this project",
            )
        return project

    async def _to_read(self, project: Project, pinned_ids: set[int] | None = None) -> ProjectRead:
        # Ensure all scalar + relationship attributes are loaded (avoids
        # sync lazy-load MissingGreenlet errors after commit/expire).
        await self.db.refresh(project, attribute_names=[
            "id", "title", "description", "created_by",
            "created_at", "updated_at", "members",
        ])
        issue_count = await self.repo.get_issue_count(project.id)
        members = []
        owner_found = False
        for m in project.members:
            username = None
            if hasattr(m, "user") and m.user is not None:
                username = m.user.username
            is_owner = m.user_id == project.created_by
            if is_owner:
                owner_found = True
            members.append({
                "user_id": m.user_id,
                "username": username,
                "added_at": m.added_at,
                "is_owner": is_owner,
            })
        # Ensure the owner always appears even if not in project_members
        if not owner_found:
            owner = await self.users.get_by_id(project.created_by)
            members.insert(0, {
                "user_id": project.created_by,
                "username": owner.username if owner else None,
                "added_at": project.created_at,
                "is_owner": True,
            })
        return ProjectRead(
            id=project.id,
            title=project.title,
            description=project.description,
            created_by=project.created_by,
            created_at=project.created_at,
            updated_at=project.updated_at,
            members=members,
            issue_count=issue_count,
            is_pinned=project.id in (pinned_ids or set()),
        )
