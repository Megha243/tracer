"""Auth endpoints (v1): register, login, refresh, logout, me."""

import logging

from fastapi import APIRouter, Cookie, Depends, Header, HTTPException, Request, Response, status
from fastapi.security import OAuth2PasswordRequestForm
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.core.database import get_db
from app.core.deps import get_current_user
from app.core.rate_limit import limiter
from app.core.security import clear_auth_cookies, set_auth_cookies
from app.models.user import User
from app.schemas.password_reset import (
    ForgotPasswordRequest,
    ResetPasswordRequest,
    VerifyEmailRequest,
)
from app.schemas.token import RefreshRequest, TokenPair
from app.schemas.user import UserCreate, UserRead
from app.services.auth import AuthService

logger = logging.getLogger(__name__)


# Mounted at /api/v1/auth by the v1 router; 'auth' groups endpoints in Swagger
router = APIRouter(prefix="/auth", tags=["auth"])


@router.post(
    "/register",
    response_model=UserRead,
    status_code=status.HTTP_201_CREATED,
    summary="Register a new user",
)
@limiter.limit(settings.RATE_LIMIT_REGISTER)
async def register(
    request: Request,
    data: UserCreate,
    db: AsyncSession = Depends(get_db),
    origin: str | None = Header(default=None),
) -> User:
    """Validate payload and create a user (409-ish 400 on duplicates)."""
    # 'request' is required by slowapi for key extraction — don't remove
    client_ip = request.client.host if request.client else "-"
    try:
        user = await AuthService(db).register(data, origin=origin)
    except HTTPException as exc:
        logger.warning(
            "register failed ip=%s email=%s status=%s reason=%s",
            client_ip,
            data.email,
            exc.status_code,
            exc.detail,
        )
        raise
    logger.info("register ok ip=%s email=%s user_id=%s", client_ip, user.email, user.id)
    return user


@router.post(
    "/verify-email",
    response_model=TokenPair,
    summary="Verify a user's email and auto-login",
)
async def verify_email(
    body: VerifyEmailRequest,
    response: Response,
    db: AsyncSession = Depends(get_db),
) -> TokenPair:
    tokens = await AuthService(db).verify_email(body.token)
    set_auth_cookies(response, tokens.access_token, tokens.refresh_token)
    return tokens


@router.post(
    "/resend-verification",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Resend verification email",
)
async def resend_verification(
    body: ForgotPasswordRequest,
    db: AsyncSession = Depends(get_db),
    origin: str | None = Header(default=None),
) -> None:
    await AuthService(db).resend_verification_email(body.email, origin=origin)


@router.post(
    "/forgot-password",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Request a password reset email",
)
async def forgot_password(
    request: Request,
    body: ForgotPasswordRequest,
    db: AsyncSession = Depends(get_db),
    origin: str | None = Header(default=None),
) -> None:
    _ = request
    await AuthService(db).forgot_password(body.email, origin=origin)


@router.post(
    "/reset-password",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Reset password using emailed token",
)
async def reset_password(
    request: Request,
    body: ResetPasswordRequest,
    db: AsyncSession = Depends(get_db),
) -> None:
    _ = request
    await AuthService(db).reset_password(token=body.token, new_password=body.new_password)


@router.post("/login", response_model=TokenPair, summary="Exchange credentials for tokens")
@limiter.limit(settings.RATE_LIMIT_LOGIN)
async def login(
    request: Request,
    response: Response,
    # OAuth2PasswordRequestForm expects form-encoded fields 'username' + 'password'.
    # We treat 'username' as the user's email so Swagger's Authorize dialog works.
    form: OAuth2PasswordRequestForm = Depends(),
    db: AsyncSession = Depends(get_db),
) -> TokenPair:
    client_ip = request.client.host if request.client else "-"
    try:
        tokens = await AuthService(db).login(email=form.username, password=form.password)
    except HTTPException as exc:
        # WARN so failed-login storms surface in aggregated logs
        logger.warning(
            "login failed ip=%s email=%s status=%s",
            client_ip,
            form.username,
            exc.status_code,
        )
        raise
    logger.info("login ok ip=%s email=%s", client_ip, form.username)
    # Also attach tokens as HttpOnly cookies so browsers can stay signed in
    set_auth_cookies(response, tokens.access_token, tokens.refresh_token)
    return tokens


@router.post("/refresh", response_model=TokenPair, summary="Rotate a refresh token")
@limiter.limit(settings.RATE_LIMIT_REFRESH)
async def refresh(
    request: Request,
    response: Response,
    db: AsyncSession = Depends(get_db),
    # Accept the token from body OR cookie — body wins if both provided
    body: RefreshRequest | None = None,
    cookie_refresh: str | None = Cookie(default=None, alias=settings.REFRESH_COOKIE_NAME),
) -> TokenPair:
    client_ip = request.client.host if request.client else "-"
    token = (body.refresh_token if body else None) or cookie_refresh
    if not token:
        logger.debug("refresh skipped ip=%s reason=missing_token", client_ip)
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED, detail="Missing refresh token"
        )
    try:
        tokens = await AuthService(db).refresh(token)
    except HTTPException as exc:
        # Rotation storms and replay attempts show up as WARN with status=401
        logger.warning(
            "refresh failed ip=%s status=%s reason=%s",
            client_ip,
            exc.status_code,
            exc.detail,
        )
        raise
    logger.info("refresh ok ip=%s", client_ip)
    # Rotate the cookie values too
    set_auth_cookies(response, tokens.access_token, tokens.refresh_token)
    return tokens


@router.post(
    "/logout",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Revoke a refresh token",
)
async def logout(
    response: Response,
    db: AsyncSession = Depends(get_db),
    body: RefreshRequest | None = None,
    cookie_refresh: str | None = Cookie(default=None, alias=settings.REFRESH_COOKIE_NAME),
) -> None:
    # Always 204 — we don't leak whether the token existed
    token = (body.refresh_token if body else None) or cookie_refresh
    if token:
        await AuthService(db).logout(token)
    # Clear cookies regardless, so the browser state is clean
    clear_auth_cookies(response)


@router.get("/me", response_model=UserRead, summary="Get the current user")
async def me(current_user: User = Depends(get_current_user)) -> User:
    # get_current_user does all the token validation and DB lookup
    return current_user
