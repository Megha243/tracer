"""Repository for Project and ProjectMember."""

from __future__ import annotations

from uuid import UUID

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.models.issue import Issue
from app.models.project import PinnedProject, Project, ProjectMember


class ProjectRepository:
    def __init__(self, db: AsyncSession):
        self.db = db

    async def create(self, *, project: Project) -> Project:
        self.db.add(project)
        await self.db.commit()
        await self.db.refresh(project, attribute_names=["members"])
        return project

    async def get_by_id(self, project_id: int) -> Project | None:
        stmt = (
            select(Project)
            .where(Project.id == project_id)
            .options(selectinload(Project.members))
        )
        result = await self.db.execute(stmt)
        return result.scalar_one_or_none()

    async def list_for_user(
        self, *, user_id: UUID, offset: int = 0, limit: int = 20
    ) -> list[Project]:
        """Return projects where the user is creator or member."""
        stmt = (
            select(Project)
            .outerjoin(ProjectMember, ProjectMember.project_id == Project.id)
            .where(
                (Project.created_by == user_id)
                | (ProjectMember.user_id == user_id)
            )
            .options(selectinload(Project.members))
            .distinct()
            .order_by(Project.id.desc())
            .offset(offset)
            .limit(limit)
        )
        result = await self.db.execute(stmt)
        return list(result.scalars().all())

    async def update(self, *, project: Project) -> Project:
        await self.db.commit()
        await self.db.refresh(project, attribute_names=["members"])
        return project

    async def delete(self, *, project: Project) -> None:
        await self.db.delete(project)
        await self.db.commit()

    async def add_member(self, *, project_id: int, user_id: UUID) -> ProjectMember:
        member = ProjectMember(project_id=project_id, user_id=user_id)
        self.db.add(member)
        await self.db.commit()
        await self.db.refresh(member)
        return member

    async def list_members(
        self, *, project_id: int, offset: int = 0, limit: int = 20
    ) -> list[ProjectMember]:
        stmt = (
            select(ProjectMember)
            .where(ProjectMember.project_id == project_id)
            .order_by(ProjectMember.added_at)
            .offset(offset)
            .limit(limit)
        )
        result = await self.db.execute(stmt)
        return list(result.scalars().all())

    async def remove_member(self, *, project_id: int, user_id: UUID) -> None:
        stmt = select(ProjectMember).where(
            ProjectMember.project_id == project_id,
            ProjectMember.user_id == user_id,
        )
        result = await self.db.execute(stmt)
        member = result.scalar_one_or_none()
        if member:
            await self.db.delete(member)
            await self.db.commit()

    async def is_member(self, *, project_id: int, user_id: UUID) -> bool:
        stmt = select(ProjectMember).where(
            ProjectMember.project_id == project_id,
            ProjectMember.user_id == user_id,
        )
        result = await self.db.execute(stmt)
        return result.scalar_one_or_none() is not None

    async def get_issue_count(self, project_id: int) -> int:
        stmt = select(func.count()).select_from(Issue).where(Issue.project_id == project_id)
        result = await self.db.execute(stmt)
        return result.scalar() or 0

    # ---- pinning ----

    async def pin(self, *, user_id: UUID, project_id: int) -> None:
        pin = PinnedProject(user_id=user_id, project_id=project_id)
        self.db.add(pin)
        await self.db.commit()

    async def unpin(self, *, user_id: UUID, project_id: int) -> None:
        stmt = select(PinnedProject).where(
            PinnedProject.user_id == user_id,
            PinnedProject.project_id == project_id,
        )
        result = await self.db.execute(stmt)
        pin = result.scalar_one_or_none()
        if pin:
            await self.db.delete(pin)
            await self.db.commit()

    async def is_pinned(self, *, user_id: UUID, project_id: int) -> bool:
        stmt = select(PinnedProject).where(
            PinnedProject.user_id == user_id,
            PinnedProject.project_id == project_id,
        )
        result = await self.db.execute(stmt)
        return result.scalar_one_or_none() is not None

    async def get_pinned_ids(self, *, user_id: UUID) -> set[int]:
        stmt = select(PinnedProject.project_id).where(
            PinnedProject.user_id == user_id
        )
        result = await self.db.execute(stmt)
        return {row[0] for row in result.all()}
