from __future__ import annotations

import logging
from uuid import UUID

from fastapi import HTTPException, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.cache import cache_get, cache_invalidate, cache_set, make_cache_key
from app.models.issue import ALLOWED_STATUS_TRANSITIONS, Issue, IssueStatus
from app.models.tag import ProjectTag
from app.models.user import User, UserRole
from app.repositories.issue import IssueRepository
from app.repositories.project import ProjectRepository
from app.schemas.issue import IssueCreate, IssueUpdate, PaginatedIssueList

logger = logging.getLogger(__name__)


class IssueService:
    def __init__(self, db: AsyncSession):
        self.db = db
        self.repo = IssueRepository(db)

    async def create(self, *, data: IssueCreate, current_user: User) -> Issue:
        issue = Issue(
            title=data.title,
            description=data.description,
            status=data.status.value,
            priority=data.priority.value,
            assignee_id=data.assignee_id,
            created_by=current_user.id,
            project_id=data.project_id,
        )
        if data.tags and data.project_id is not None:
            issue.tags = await self._resolve_tags(
                project_id=data.project_id, tag_names=data.tags
            )
        result = await self.repo.create(issue=issue)
        await cache_invalidate("tracer:issues:*")
        return result

    async def get(self, *, issue_id: int) -> Issue:
        issue = await self.repo.get_by_id(issue_id)
        if issue is None:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Issue not found")
        return issue

    async def list(
        self,
        *,
        status: str | None,
        priority: str | None,
        assignee_id: UUID | None,
        project_id: int | None,
        q: str | None,
        tag: str | None = None,
        sort_by: str = "created_at",
        sort_order: str = "desc",
        offset: int,
        limit: int,
    ) -> PaginatedIssueList:
        cache_key = make_cache_key(
            "issues:list",
            status=status,
            priority=priority,
            assignee_id=assignee_id,
            project_id=project_id,
            q=q,
            tag=tag,
            sort_by=sort_by,
            sort_order=sort_order,
            offset=offset,
            limit=limit,
        )
        cached = await cache_get(cache_key)
        if cached is not None:
            logger.debug("Cache HIT for %s", cache_key)
            return PaginatedIssueList(**cached)

        items = await self.repo.list(
            status=status,
            priority=priority,
            assignee_id=assignee_id,
            project_id=project_id,
            q=q,
            tag=tag,
            sort_by=sort_by,
            sort_order=sort_order,
            offset=offset,
            limit=limit,
        )
        total = await self.repo.count(
            status=status,
            priority=priority,
            assignee_id=assignee_id,
            project_id=project_id,
            q=q,
            tag=tag,
        )
        result = PaginatedIssueList(
            items=items,
            total=total,
            offset=offset,
            limit=limit,
        )
        await cache_set(cache_key, result.model_dump(mode="json"), ttl=30)
        return result

    async def update(self, *, issue_id: int, data: IssueUpdate, current_user: User) -> Issue:
        issue = await self.get(issue_id=issue_id)
        # Owners, assignee, and creator can always update.
        # Any project member is also allowed (e.g. drag-and-drop status change).
        is_privileged = (
            UserRole(current_user.role) == UserRole.OWNER
            or issue.created_by == current_user.id
            or issue.assignee_id == current_user.id
        )
        if not is_privileged:
            is_member = issue.project_id is not None and await ProjectRepository(
                self.db,
            ).is_member(project_id=issue.project_id, user_id=current_user.id)
            if not is_member:
                raise HTTPException(
                    status_code=status.HTTP_403_FORBIDDEN,
                    detail=(
                        "Only project members, the issue creator,"
                        " assignee, or an owner can update this issue"
                    ),
                )

        if data.status is not None:
            self._validate_status_transition(
                current=IssueStatus(issue.status),
                target=data.status,
            )
        if data.title is not None:
            issue.title = data.title
        if "description" in data.model_fields_set:
            issue.description = data.description
        if data.status is not None:
            issue.status = data.status.value
        if data.priority is not None:
            issue.priority = data.priority.value
        if "assignee_id" in data.model_fields_set:
            issue.assignee_id = data.assignee_id

        if data.tags is not None:
            issue.tags.clear()
            if data.tags and issue.project_id is not None:
                issue.tags = await self._resolve_tags(
                    project_id=issue.project_id, tag_names=data.tags
                )

        result = await self.repo.update(issue=issue)
        await cache_invalidate("tracer:issues:*")
        return result

    @staticmethod
    def _validate_status_transition(*, current: IssueStatus, target: IssueStatus) -> None:
        if target == current:
            return
        allowed = ALLOWED_STATUS_TRANSITIONS.get(current, set())
        if target not in allowed:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
                detail={
                    "message": "Invalid status transition",
                    "from": current.value,
                    "to": target.value,
                    "allowed": sorted(s.value for s in allowed),
                },
            )

    async def _resolve_tags(
        self, *, project_id: int, tag_names: list[str]
    ) -> list[ProjectTag]:
        """Resolve tag name strings to ProjectTag objects, creating missing ones."""
        normalized = list({t.strip().lower()[:50] for t in tag_names if t.strip()})
        if not normalized:
            return []

        # Fetch existing project tags matching the names
        stmt = select(ProjectTag).where(
            ProjectTag.project_id == project_id,
            ProjectTag.name.in_(normalized),
        )
        result = await self.db.execute(stmt)
        existing = {tag.name: tag for tag in result.scalars().all()}

        tags: list[ProjectTag] = []
        for name in normalized:
            if name in existing:
                tags.append(existing[name])
            else:
                # Auto-create project tag if it doesn't exist yet
                new_tag = ProjectTag(project_id=project_id, name=name)
                self.db.add(new_tag)
                await self.db.flush()
                tags.append(new_tag)

        return tags

    async def delete(self, *, issue_id: int, current_user: User) -> None:
        issue = await self.get(issue_id=issue_id)
        # Owners can delete any issue; devs can only delete their own
        if UserRole(current_user.role) != UserRole.OWNER and issue.created_by != current_user.id:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Only the issue creator or an owner can delete this issue",
            )
        await self.repo.delete(issue=issue)
        await cache_invalidate("tracer:issues:*")
