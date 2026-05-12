"""User endpoints (v1): list users, profile management."""

from fastapi import APIRouter, Depends, Query
from pydantic import BaseModel
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.core.deps import get_current_user
from app.models.user import User
from app.repositories.user import UserRepository
from app.schemas.user import ChangePasswordRequest, UserRead, UserUpdate, UserWithProjects
from app.services.auth import ProfileService

router = APIRouter(prefix="/users", tags=["users"])


@router.get("/me", response_model=UserRead, summary="Get current user profile")
async def get_me(
    current_user: User = Depends(get_current_user),
) -> UserRead:
    return current_user


@router.patch("/me", response_model=UserRead, summary="Update current user profile")
async def update_me(
    data: UserUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> UserRead:
    svc = ProfileService(db)
    return await svc.update_profile(current_user, username=data.username)


@router.post(
    "/me/change-password",
    status_code=204,
    summary="Change current user password",
)
async def change_password(
    data: ChangePasswordRequest,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> None:
    svc = ProfileService(db)
    await svc.change_password(
        current_user,
        current_password=data.current_password,
        new_password=data.new_password,
    )


@router.get("", response_model=list[UserRead], summary="List all users")
async def list_users(
    offset: int = Query(default=0, ge=0),
    limit: int = Query(default=50, ge=1, le=200),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> list[UserRead]:
    _ = current_user
    return await UserRepository(db).list_all(offset=offset, limit=limit)


@router.get(
    "/with-projects",
    response_model=list[UserWithProjects],
    summary="List all users with their owned projects",
)
async def list_users_with_projects(
    offset: int = Query(default=0, ge=0),
    limit: int = Query(default=50, ge=1, le=200),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> list[UserWithProjects]:
    _ = current_user
    return await UserRepository(db).list_all_with_projects(offset=offset, limit=limit)


class CheckEmailsRequest(BaseModel):
    emails: list[str]


class CheckEmailsResponse(BaseModel):
    valid: list[str]
    invalid: list[str]


@router.post(
    "/check-emails",
    response_model=CheckEmailsResponse,
    summary="Check which emails exist in the system",
)
async def check_emails(
    data: CheckEmailsRequest,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> CheckEmailsResponse:
    """Given a list of emails, return which ones belong to registered users."""
    _ = current_user
    repo = UserRepository(db)
    valid: list[str] = []
    invalid: list[str] = []
    for email in data.emails:
        normalized = email.strip().lower()
        if not normalized:
            continue
        user = await repo.get_by_email(normalized)
        if user:
            valid.append(normalized)
        else:
            invalid.append(normalized)
    return CheckEmailsResponse(valid=valid, invalid=invalid)
