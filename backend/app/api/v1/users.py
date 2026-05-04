"""User endpoints (v1): list users, profile management."""

from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.core.deps import get_current_user
from app.models.user import User
from app.repositories.user import UserRepository
from app.schemas.user import ChangePasswordRequest, UserRead, UserUpdate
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
