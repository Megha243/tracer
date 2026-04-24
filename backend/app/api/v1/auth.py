"""Auth endpoints (v1): register, login, refresh, logout, me."""

from fastapi import APIRouter, Depends, status
from fastapi.security import OAuth2PasswordRequestForm
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.core.deps import get_current_user
from app.models.user import User
from app.schemas.token import RefreshRequest, TokenPair
from app.schemas.user import UserCreate, UserRead
from app.services.auth import AuthService


# Mounted at /api/v1/auth by the v1 router; 'auth' groups endpoints in Swagger
router = APIRouter(prefix="/auth", tags=["auth"])


@router.post(
    "/register",
    response_model=UserRead,
    status_code=status.HTTP_201_CREATED,
    summary="Register a new user",
)
async def register(data: UserCreate, db: AsyncSession = Depends(get_db)) -> User:
    """Validate payload and create a user (409-ish 400 on duplicates)."""
    return await AuthService(db).register(data)


@router.post(
    "/login", response_model=TokenPair, summary="Exchange credentials for tokens"
)
async def login(
    # OAuth2PasswordRequestForm expects form-encoded fields 'username' + 'password'.
    # We treat 'username' as the user's email so Swagger's Authorize dialog works.
    form: OAuth2PasswordRequestForm = Depends(),
    db: AsyncSession = Depends(get_db),
) -> TokenPair:
    return await AuthService(db).login(email=form.username, password=form.password)


@router.post("/refresh", response_model=TokenPair, summary="Rotate a refresh token")
async def refresh(
    body: RefreshRequest, db: AsyncSession = Depends(get_db)
) -> TokenPair:
    return await AuthService(db).refresh(body.refresh_token)


@router.post(
    "/logout",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Revoke a refresh token",
)
async def logout(body: RefreshRequest, db: AsyncSession = Depends(get_db)) -> None:
    # Always 204 — we don't leak whether the token existed
    await AuthService(db).logout(body.refresh_token)


@router.get("/me", response_model=UserRead, summary="Get the current user")
async def me(current_user: User = Depends(get_current_user)) -> User:
    # get_current_user does all the token validation and DB lookup
    return current_user
