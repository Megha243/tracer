"""Service layer for project-level tag management."""

from __future__ import annotations

from fastapi import HTTPException, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.project import Project
from app.models.tag import ProjectTag
from app.models.user import User, UserRole
from app.repositories.project import ProjectRepository
from app.schemas.tag import ProjectTagRead


class ProjectTagService:
    def __init__(self, db: AsyncSession):
        self.db = db
        self.project_repo = ProjectRepository(db)

    async def _authorize(self, project_id: int, current_user: User) -> Project:
        """Verify the user is a member of the project."""
        project = await self.project_repo.get_by_id(project_id)
        if project is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND, detail="Project not found"
            )
        if UserRole(current_user.role) == UserRole.OWNER:
            return project
        is_member = await self.project_repo.is_member(
            project_id=project_id, user_id=current_user.id
        )
        if not is_member and project.created_by != current_user.id:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Not a member of this project",
            )
        return project

    async def list(
        self, *, project_id: int, current_user: User
    ) -> list[ProjectTagRead]:
        await self._authorize(project_id, current_user)

        stmt = (
            select(ProjectTag)
            .where(ProjectTag.project_id == project_id)
            .order_by(ProjectTag.name)
        )
        result = await self.db.execute(stmt)
        return [ProjectTagRead.model_validate(t) for t in result.scalars().all()]

    async def create(
        self, *, project_id: int, name: str, current_user: User
    ) -> ProjectTagRead:
        project = await self._authorize(project_id, current_user)
        # Only project creator or global owner can create tags
        if (
            UserRole(current_user.role) != UserRole.OWNER
            and project.created_by != current_user.id
        ):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Only the project owner can create tags",
            )
        normalized = name.strip().lower()[:50]
        if not normalized:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail="Tag name cannot be empty",
            )
        # Check for duplicate
        stmt = select(ProjectTag).where(
            ProjectTag.project_id == project_id,
            ProjectTag.name == normalized,
        )
        result = await self.db.execute(stmt)
        if result.scalar_one_or_none():
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=f"Tag '{normalized}' already exists in this project",
            )
        tag = ProjectTag(project_id=project_id, name=normalized)
        self.db.add(tag)
        await self.db.commit()
        await self.db.refresh(tag)
        return ProjectTagRead.model_validate(tag)

    async def delete(
        self, *, project_id: int, tag_id: int, current_user: User
    ) -> None:
        project = await self._authorize(project_id, current_user)
        # Only project creator or owner can delete tags
        if (
            UserRole(current_user.role) != UserRole.OWNER
            and project.created_by != current_user.id
        ):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Only the project creator or an owner can delete tags",
            )
        stmt = select(ProjectTag).where(
            ProjectTag.id == tag_id, ProjectTag.project_id == project_id
        )
        result = await self.db.execute(stmt)
        tag = result.scalar_one_or_none()
        if tag is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND, detail="Tag not found"
            )
        await self.db.delete(tag)
        await self.db.commit()
