"""
Authentication HTTP endpoints (v1).

All routes are mounted under ``/api/v1/auth`` by the v1 router.
Each handler is deliberately thin — it parses the request, calls the
``AuthService``, and returns the result. All real logic lives in the
service layer so it can be unit-tested without FastAPI.

Endpoints
---------
- ``POST /register`` — create an account.
- ``POST /login``    — exchange email+password for tokens.
- ``POST /refresh``  — rotate a refresh token into a fresh pair.
- ``POST /logout``   — revoke a refresh token.
- ``GET  /me``       — return the authenticated user's profile.
"""

from fastapi import APIRouter, Depends, status
from fastapi.security import OAuth2PasswordRequestForm
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.core.deps import get_current_user
from app.models.user import User
from app.schemas.token import RefreshRequest, TokenPair
from app.schemas.user import UserCreate, UserRead
from app.services.auth import AuthService

#: Router that will be mounted at ``/api/v1/auth``. Tagging it groups the
#: endpoints neatly in the auto-generated Swagger docs.
router = APIRouter(prefix="/auth", tags=["auth"])


@router.post(
    "/register",
    response_model=UserRead,
    status_code=status.HTTP_201_CREATED,
    summary="Register a new user account",
)
async def register(
    data: UserCreate,
    db: AsyncSession = Depends(get_db),
) -> User:
    """Create a new user.

    The request body is validated by ``UserCreate``; business rules
    (duplicate email / username) are enforced in ``AuthService.register``.
    On success returns the public ``UserRead`` projection (no password).
    """
    return await AuthService(db).register(data)


@router.post(
    "/login",
    response_model=TokenPair,
    summary="Exchange credentials for access + refresh tokens",
)
async def login(
    # ``OAuth2PasswordRequestForm`` expects x-www-form-urlencoded fields
    # ``username`` and ``password``. We treat ``username`` as the email,
    # which is what the Swagger "Authorize" dialog will send.
    form: OAuth2PasswordRequestForm = Depends(),
    db: AsyncSession = Depends(get_db),
) -> TokenPair:
    """Authenticate with email+password and receive a token pair.

    Uses the standard OAuth2 password flow so that Swagger's "Authorize"
    button works out-of-the-box.
    """
    return await AuthService(db).login(email=form.username, password=form.password)


@router.post(
    "/refresh",
    response_model=TokenPair,
    summary="Rotate a refresh token into a new pair",
)
async def refresh(
    body: RefreshRequest,
    db: AsyncSession = Depends(get_db),
) -> TokenPair:
    """Trade a valid refresh token for a brand-new access+refresh pair.

    The old refresh token is revoked in the same transaction, so stolen
    tokens can only ever be used once.
    """
    return await AuthService(db).refresh(body.refresh_token)


@router.post(
    "/logout",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Revoke a refresh token",
)
async def logout(
    body: RefreshRequest,
    db: AsyncSession = Depends(get_db),
) -> None:
    """Revoke the supplied refresh token.

    Returns 204 regardless of whether the token existed, to avoid
    revealing token validity to unauthenticated callers.
    """
    await AuthService(db).logout(body.refresh_token)


@router.get(
    "/me",
    response_model=UserRead,
    summary="Get the currently authenticated user",
)
async def me(current_user: User = Depends(get_current_user)) -> User:
    """Return the user resolved from the ``Authorization: Bearer`` header.

    ``get_current_user`` handles token decoding, DB lookup and the 401
    response, so this handler is trivial.
    """
    return current_user
