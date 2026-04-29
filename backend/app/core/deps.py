"""FastAPI dependencies (current user extraction)."""

from uuid import UUID

from fastapi import Depends, HTTPException, Request, status
from fastapi.security import OAuth2PasswordBearer
from jose import JWTError
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.core.database import get_db
from app.core.security import decode_token
from app.models.user import User, UserRole
from app.repositories.user import UserRepository

# auto_error=False so a missing header doesn't immediately 401 —
# we want to fall back to the cookie before giving up.
oauth2_scheme = OAuth2PasswordBearer(
    tokenUrl=f"{settings.API_V1_PREFIX}/auth/login",
    auto_error=False,
)


async def get_current_user(
    request: Request,
    header_token: str | None = Depends(oauth2_scheme),
    db: AsyncSession = Depends(get_db),
) -> User:
    """Resolve the authenticated user from cookie or Authorization header."""
    # Single error used for every failure mode to avoid leaking details
    credentials_exc = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Could not validate credentials",
        headers={"WWW-Authenticate": "Bearer"},
    )

    # Prefer the cookie (browser path); fall back to Bearer header (API clients / Swagger)
    token = request.cookies.get(settings.ACCESS_COOKIE_NAME) or header_token
    if not token:
        raise credentials_exc

    try:
        payload = decode_token(token, token_type="access")
        user_id = payload.get("sub")
        if user_id is None:
            raise credentials_exc
    except JWTError as err:
        # Chain the original JWT error so logs/tracebacks retain the root cause
        raise credentials_exc from err

    # Verify the user still exists and is active (tokens outlive state changes)
    user = await UserRepository(db).get_by_id(UUID(user_id))
    if user is None or not user.is_active:
        raise credentials_exc
    return user


def require_role(*roles: UserRole):
    """Return a dependency that ensures the current user has one of the given roles."""

    async def _check(current_user: User = Depends(get_current_user)) -> User:
        if UserRole(current_user.role) not in roles:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="You do not have permission to perform this action",
            )
        return current_user

    return _check
