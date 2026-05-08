"""Password hashing (bcrypt) and JWT creation/verification.

We call the ``bcrypt`` package directly rather than via passlib because
bcrypt>=4.1 broke passlib's version-detection shim.
"""

from datetime import UTC, datetime, timedelta
from typing import Any, Literal, cast
from uuid import uuid4

import bcrypt
from fastapi import Response
from jose import JWTError, jwt

from app.core.config import settings

# bcrypt silently truncates/raises past 72 bytes — clamp for consistency
_BCRYPT_MAX_BYTES = 72

TokenType = Literal["access", "refresh"]


# ---------- Password helpers ----------
def hash_password(plain: str) -> str:
    """Return a bcrypt hash of ``plain``."""
    pw_bytes = plain.encode("utf-8")[:_BCRYPT_MAX_BYTES]
    return bcrypt.hashpw(pw_bytes, bcrypt.gensalt()).decode("utf-8")


def verify_password(plain: str, hashed: str) -> bool:
    """Constant-time verify; returns False on malformed hashes."""
    try:
        pw_bytes = plain.encode("utf-8")[:_BCRYPT_MAX_BYTES]
        return bcrypt.checkpw(pw_bytes, hashed.encode("utf-8"))
    except ValueError:
        return False


# ---------- JWT helpers ----------
def _create_token(
    subject: str,
    token_type: TokenType,
    expires_delta: timedelta,
    secret: str,
    extra_claims: dict[str, Any] | None = None,
) -> tuple[str, str, datetime]:
    """Build a signed JWT; return (token, jti, expires_at)."""
    now = datetime.now(UTC)
    expires_at = now + expires_delta
    jti = str(uuid4())
    payload: dict[str, Any] = {
        "sub": subject,
        "type": token_type,
        "iat": int(now.timestamp()),
        "exp": int(expires_at.timestamp()),
        "jti": jti,
    }
    if extra_claims:
        payload.update(extra_claims)
    token = jwt.encode(payload, secret, algorithm=settings.ALGORITHM)
    return token, jti, expires_at


def create_access_token(subject: str) -> tuple[str, str, datetime]:
    """Short-lived access token signed with SECRET_KEY."""
    return _create_token(
        subject=subject,
        token_type="access",
        expires_delta=timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES),
        secret=settings.SECRET_KEY,
    )


def create_refresh_token(subject: str) -> tuple[str, str, datetime]:
    """Long-lived refresh token signed with REFRESH_SECRET_KEY."""
    return _create_token(
        subject=subject,
        token_type="refresh",
        expires_delta=timedelta(days=settings.REFRESH_TOKEN_EXPIRE_DAYS),
        secret=settings.REFRESH_SECRET_KEY,
    )


def decode_token(token: str, token_type: TokenType) -> dict[str, Any]:
    """Decode + signature-check a JWT and enforce its 'type' claim.

    Raises jose.JWTError on expiry, bad signature, tampering, or type mismatch.
    """
    secret = settings.SECRET_KEY if token_type == "access" else settings.REFRESH_SECRET_KEY
    payload = jwt.decode(token, secret, algorithms=[settings.ALGORITHM])
    # Prevent an access token being accepted where refresh is expected (or vice-versa)
    if payload.get("type") != token_type:
        raise JWTError("Invalid token type")
    return payload


# ---------- Cookie helpers ----------
def set_auth_cookies(response: Response, access_token: str, refresh_token: str) -> None:
    """Attach access + refresh tokens as HttpOnly cookies."""
    # Cast to the Literal type Starlette expects
    samesite = cast(Literal["lax", "strict", "none"], settings.COOKIE_SAMESITE)
    # HttpOnly prevents JS from reading the cookie (XSS protection)
    response.set_cookie(
        key=settings.ACCESS_COOKIE_NAME,
        value=access_token,
        max_age=settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60,
        httponly=True,
        secure=settings.COOKIE_SECURE,
        samesite=samesite,
        domain=settings.COOKIE_DOMAIN,
        path="/",
    )
    response.set_cookie(
        key=settings.REFRESH_COOKIE_NAME,
        value=refresh_token,
        max_age=settings.REFRESH_TOKEN_EXPIRE_DAYS * 24 * 60 * 60,
        httponly=True,
        secure=settings.COOKIE_SECURE,
        samesite=samesite,
        domain=settings.COOKIE_DOMAIN,
        path="/",
    )
    # Non-httpOnly session hint so the frontend can skip /auth/me when no session
    response.set_cookie(
        key="logged_in",
        value="1",
        max_age=settings.REFRESH_TOKEN_EXPIRE_DAYS * 24 * 60 * 60,
        httponly=False,
        secure=settings.COOKIE_SECURE,
        samesite=samesite,
        domain=settings.COOKIE_DOMAIN,
        path="/",
    )


def clear_auth_cookies(response: Response) -> None:
    """Delete the auth cookies from the client."""
    response.delete_cookie(
        key=settings.ACCESS_COOKIE_NAME,
        domain=settings.COOKIE_DOMAIN,
        path="/",
    )
    response.delete_cookie(
        key=settings.REFRESH_COOKIE_NAME,
        domain=settings.COOKIE_DOMAIN,
        path="/",
    )
    response.delete_cookie(
        key="logged_in",
        domain=settings.COOKIE_DOMAIN,
        path="/",
    )
