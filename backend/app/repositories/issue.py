from __future__ import annotations

from uuid import UUID

from sqlalchemy import asc, desc, func, or_, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import joinedload, selectinload

from app.models.issue import Issue
from app.models.tag import ProjectTag, issue_tags


class IssueRepository:
    def __init__(self, db: AsyncSession):
        self.db = db

    async def create(self, *, issue: Issue) -> Issue:
        self.db.add(issue)
        await self.db.commit()
        await self.db.refresh(issue, attribute_names=["tags", "comments"])
        return issue

    async def get_by_id(self, issue_id: int) -> Issue | None:
        stmt = (
            select(Issue)
            .where(Issue.id == issue_id)
            .options(
                selectinload(Issue.tags),
                selectinload(Issue.comments),
                joinedload(Issue.creator),
                joinedload(Issue.assignee),
                joinedload(Issue.project),
            )
        )
        result = await self.db.execute(stmt)
        return result.scalar_one_or_none()

    _SORTABLE_COLUMNS = {"title", "priority", "status", "created_at", "updated_at"}

    def _apply_filters(
        self,
        stmt,
        *,
        status: str | None = None,
        priority: str | None = None,
        assignee_id: UUID | None = None,
        project_id: int | None = None,
        q: str | None = None,
        tag: str | None = None,
    ):
        if status:
            stmt = stmt.where(Issue.status == status)
        if priority:
            stmt = stmt.where(Issue.priority == priority)
        if assignee_id:
            stmt = stmt.where(Issue.assignee_id == assignee_id)
        if project_id is not None:
            stmt = stmt.where(Issue.project_id == project_id)
        if q:
            # Escape ILIKE wildcard characters from user input
            escaped = q.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")
            like = f"%{escaped}%"
            # Search by title OR tag name (via join table)
            stmt = stmt.where(
                or_(
                    Issue.title.ilike(like, escape="\\"),
                    Issue.id.in_(
                        select(issue_tags.c.issue_id)
                        .join(ProjectTag, issue_tags.c.project_tag_id == ProjectTag.id)
                        .where(ProjectTag.name.ilike(like, escape="\\"))
                    ),
                )
            )
        if tag:
            stmt = stmt.where(Issue.id.in_(
                select(issue_tags.c.issue_id)
                .join(ProjectTag, issue_tags.c.project_tag_id == ProjectTag.id)
                .where(ProjectTag.name == tag.strip().lower())
            ))
        return stmt

    async def count(
        self,
        *,
        status: str | None = None,
        priority: str | None = None,
        assignee_id: UUID | None = None,
        project_id: int | None = None,
        q: str | None = None,
        tag: str | None = None,
    ) -> int:
        stmt = select(func.count()).select_from(Issue)
        stmt = self._apply_filters(
            stmt,
            status=status,
            priority=priority,
            assignee_id=assignee_id,
            project_id=project_id,
            q=q,
            tag=tag,
        )
        result = await self.db.execute(stmt)
        return result.scalar_one()

    async def list(
        self,
        *,
        status: str | None = None,
        priority: str | None = None,
        assignee_id: UUID | None = None,
        project_id: int | None = None,
        q: str | None = None,
        tag: str | None = None,
        sort_by: str = "created_at",
        sort_order: str = "desc",
        offset: int = 0,
        limit: int = 50,
    ) -> list[Issue]:
        stmt = select(Issue).options(
            selectinload(Issue.tags),
            selectinload(Issue.comments),
            joinedload(Issue.creator),
            joinedload(Issue.assignee),
        )

        stmt = self._apply_filters(
            stmt,
            status=status,
            priority=priority,
            assignee_id=assignee_id,
            project_id=project_id,
            q=q,
            tag=tag,
        )

        col_name = sort_by if sort_by in self._SORTABLE_COLUMNS else "created_at"
        column = getattr(Issue, col_name)
        direction = asc if sort_order == "asc" else desc
        stmt = stmt.order_by(direction(column)).offset(offset).limit(limit)
        result = await self.db.execute(stmt)
        return list(result.scalars().all())

    async def update(self, *, issue: Issue) -> Issue:
        await self.db.commit()
        await self.db.refresh(issue)
        await self.db.refresh(issue, attribute_names=["tags", "comments"])
        return issue

    async def delete(self, *, issue: Issue) -> None:
        await self.db.delete(issue)
        await self.db.commit()
