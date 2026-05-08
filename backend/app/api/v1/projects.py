"""Project API endpoints (v1)."""

from __future__ import annotations

from fastapi import APIRouter, Depends, Header, Query, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.core.deps import get_current_user
from app.models.user import User
from app.schemas.project import (
    AddMemberRequest,
    ProjectCreate,
    ProjectMemberRead,
    ProjectRead,
    ProjectUpdate,
    RemoveMemberRequest,
)
from app.services.projects import ProjectService

router = APIRouter(prefix="/projects", tags=["projects"])


@router.post(
    "",
    response_model=ProjectRead,
    status_code=status.HTTP_201_CREATED,
    summary="Create a project",
)
async def create_project(
    data: ProjectCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
    origin: str | None = Header(default=None),
) -> ProjectRead:
    return await ProjectService(db).create(data=data, current_user=current_user, origin=origin)


@router.get("", response_model=list[ProjectRead], summary="List my projects")
async def list_projects(
    offset: int = Query(default=0, ge=0),
    limit: int = Query(default=20, ge=1, le=100),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> list[ProjectRead]:
    return await ProjectService(db).list(
        current_user=current_user, offset=offset, limit=limit
    )


@router.get("/{project_id}", response_model=ProjectRead, summary="Get a project")
async def get_project(
    project_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> ProjectRead:
    return await ProjectService(db).get(project_id=project_id, current_user=current_user)


@router.patch("/{project_id}", response_model=ProjectRead, summary="Update a project")
async def update_project(
    project_id: int,
    data: ProjectUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> ProjectRead:
    return await ProjectService(db).update(
        project_id=project_id, data=data, current_user=current_user
    )


@router.delete(
    "/{project_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Delete a project",
)
async def delete_project(
    project_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> None:
    await ProjectService(db).delete(project_id=project_id, current_user=current_user)


@router.post(
    "/{project_id}/members",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Add a member to a project",
)
async def add_member(
    project_id: int,
    body: AddMemberRequest,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> None:
    await ProjectService(db).add_member(
        project_id=project_id, email=body.email, current_user=current_user
    )


@router.get(
    "/{project_id}/members",
    response_model=list[ProjectMemberRead],
    summary="List project members",
)
async def list_members(
    project_id: int,
    offset: int = Query(default=0, ge=0),
    limit: int = Query(default=20, ge=1, le=100),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> list[ProjectMemberRead]:
    return await ProjectService(db).list_members(
        project_id=project_id,
        current_user=current_user,
        offset=offset,
        limit=limit,
    )


@router.delete(
    "/{project_id}/members",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Remove a member from a project",
)
async def remove_member(
    project_id: int,
    body: RemoveMemberRequest,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> None:
    await ProjectService(db).remove_member(
        project_id=project_id, user_id=body.user_id, current_user=current_user
    )


@router.post(
    "/{project_id}/pin",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Pin a project",
)
async def pin_project(
    project_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> None:
    await ProjectService(db).pin(project_id=project_id, current_user=current_user)


@router.delete(
    "/{project_id}/pin",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Unpin a project",
)
async def unpin_project(
    project_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> None:
    await ProjectService(db).unpin(project_id=project_id, current_user=current_user)


# ---------------------------------------------------------------------------
# Project Tags
# ---------------------------------------------------------------------------

from app.schemas.tag import ProjectTagCreate, ProjectTagRead  # noqa: E402
from app.services.project_tags import ProjectTagService  # noqa: E402


@router.get(
    "/{project_id}/tags",
    response_model=list[ProjectTagRead],
    summary="List project tags",
)
async def list_project_tags(
    project_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> list[ProjectTagRead]:
    return await ProjectTagService(db).list(project_id=project_id, current_user=current_user)


@router.post(
    "/{project_id}/tags",
    response_model=ProjectTagRead,
    status_code=status.HTTP_201_CREATED,
    summary="Create a project tag",
)
async def create_project_tag(
    project_id: int,
    body: ProjectTagCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> ProjectTagRead:
    return await ProjectTagService(db).create(
        project_id=project_id, name=body.name, current_user=current_user
    )


@router.delete(
    "/{project_id}/tags/{tag_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Delete a project tag",
)
async def delete_project_tag(
    project_id: int,
    tag_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> None:
    await ProjectTagService(db).delete(
        project_id=project_id, tag_id=tag_id, current_user=current_user
    )
