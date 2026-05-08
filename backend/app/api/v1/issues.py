from __future__ import annotations

from uuid import UUID

from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.core.deps import get_current_user
from app.models.user import User
from app.schemas.issue import IssueCreate, IssueRead, IssueUpdate, PaginatedIssueList
from app.services.issues import IssueService

router = APIRouter(prefix="/issues", tags=["issues"])


@router.get("", response_model=PaginatedIssueList, summary="List issues")
async def list_issues(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
    status_filter: str | None = Query(default=None, alias="status"),
    priority: str | None = Query(default=None),
    assignee: UUID | None = Query(default=None),
    project_id: int | None = Query(default=None),
    q: str | None = Query(default=None, description="Search by title"),
    tag: str | None = Query(default=None, description="Filter by tag name"),
    sort_by: str = Query(
        default="created_at",
        description="Sort field: title, priority, status, created_at, updated_at",
    ),
    sort_order: str = Query(default="desc", description="asc or desc"),
    offset: int = Query(default=0, ge=0),
    limit: int = Query(default=50, ge=1, le=100),
) -> PaginatedIssueList:
    _ = current_user
    return await IssueService(db).list(
        status=status_filter,
        priority=priority,
        assignee_id=assignee,
        project_id=project_id,
        q=q,
        tag=tag,
        sort_by=sort_by,
        sort_order=sort_order,
        offset=offset,
        limit=limit,
    )


@router.post(
    "",
    response_model=IssueRead,
    status_code=status.HTTP_201_CREATED,
    summary="Create an issue",
)
async def create_issue(
    data: IssueCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> IssueRead:
    return await IssueService(db).create(data=data, current_user=current_user)


@router.get("/{issue_id}", response_model=IssueRead, summary="Get an issue")
async def get_issue(
    issue_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> IssueRead:
    _ = current_user
    return await IssueService(db).get(issue_id=issue_id)


@router.put("/{issue_id}", response_model=IssueRead, summary="Replace an issue")
async def replace_issue(
    issue_id: int,
    data: IssueCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> IssueRead:
    # Treat PUT as full update; IssueUpdate expects optionals, so convert
    update = IssueUpdate(
        title=data.title,
        description=data.description,
        status=data.status,
        priority=data.priority,
        assignee_id=data.assignee_id,
        tags=data.tags,
    )
    return await IssueService(db).update(issue_id=issue_id, data=update, current_user=current_user)


@router.patch("/{issue_id}", response_model=IssueRead, summary="Update an issue")
async def update_issue(
    issue_id: int,
    data: IssueUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> IssueRead:
    return await IssueService(db).update(issue_id=issue_id, data=data, current_user=current_user)


@router.delete("/{issue_id}", status_code=status.HTTP_204_NO_CONTENT, summary="Delete an issue")
async def delete_issue(
    issue_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> None:
    await IssueService(db).delete(issue_id=issue_id, current_user=current_user)
