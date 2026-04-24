"""
Password hashing (bcrypt) and JWT token creation/verification.
Why bcrypt via passlib:
- Industry standard; slow on purpose to resist brute force.
Why JWT:
- Stateless access tokens; refresh tokens are still checked against DB (hybrid).
"""

from datetime import datetime, timedelta, timezone
from typing import Any, Literal
from uuid import uuid4
from jose import JWTError, jwt
from passlib.context import CryptContext
from app.core.config import settings

# passlib handles bcrypt under the hood and manages rehash/verify logic.
_pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")
TokenType = Literal["access", "refresh"]


# ---------- Password helpers ----------
def hash_password(plain: str) -> str:
    """Return a bcrypt hash of the plaintext password."""
    return _pwd_context.hash(plain)

def verify_password(plain: str, hashed: str) -> bool:
    """Constant-time verify a plaintext password against a stored hash."""
    return _pwd_context.verify(plain, hashed)

# ---------- JWT helpers ----------
def _create_token(
    subject: str,
    token_type: TokenType,
    expires_delta: timedelta,
    secret: str,
    extra_claims: dict[str, Any] | None = None,
) -> tuple[str, str, datetime]:
    """
    Build a signed JWT.
    Returns (token, jti, expires_at) so callers can persist the jti if needed.
    """
    now = datetime.now(timezone.utc)
    expires_at = now + expires_delta
    jti = str(uuid4())                      # unique ID per token; used to revoke refresh tokens
    payload: dict[str, Any] = {
        "sub": subject,                     # user id
        "type": token_type,                 # "access" or "refresh"
        "iat": int(now.timestamp()),
        "exp": int(expires_at.timestamp()),
        "jti": jti,
    }
    if extra_claims:
        payload.update(extra_claims)
    token = jwt.encode(payload, secret, algorithm=settings.ALGORITHM)
    return token, jti, expires_at


def create_access_token(subject: str) -> tuple[str, str, datetime]:
    return _create_token(
        subject=subject,
        token_type="access",
        expires_delta=timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES),
        secret=settings.SECRET_KEY,
    )


def create_refresh_token(subject: str) -> tuple[str, str, datetime]:
    return _create_token(
        subject=subject,
        token_type="refresh",
        expires_delta=timedelta(days=settings.REFRESH_TOKEN_EXPIRE_DAYS),
        secret=settings.REFRESH_SECRET_KEY,
    )


def decode_token(token: str, token_type: TokenType) -> dict[str, Any]:
    """
    Decode & validate a JWT. Raises JWTError on any failure
    (expired, bad signature, wrong type, tampering).
    """
    secret = settings.SECRET_KEY if token_type == "access" else settings.REFRESH_SECRET_KEY
    payload = jwt.decode(token, secret, algorithms=[settings.ALGORITHM])
    if payload.get("type") != token_type:   # prevent cross-use of access vs refresh
        raise JWTError("Invalid token type")
    return payload