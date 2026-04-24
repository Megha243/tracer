"""
Password hashing (bcrypt) and JWT token creation/verification.

Why bcrypt
----------
- Industry standard adaptive hash; deliberately slow to resist brute force.
- We call the ``bcrypt`` package directly rather than going through
  ``passlib``, because recent ``bcrypt`` releases (>=4.1) broke passlib's
  version-detection shim. Using the library directly keeps things simple
  and future-proof.

Why JWT
-------
- Access tokens are stateless: the server can validate them without a DB hit.
- Refresh tokens are JWT *and* recorded in the DB, giving us revocation.
"""

from datetime import datetime, timedelta, timezone
from typing import Any, Literal
from uuid import uuid4

import bcrypt
from jose import JWTError, jwt

from app.core.config import settings

#: bcrypt silently refuses passwords longer than 72 bytes. We enforce the limit
#: in the schema layer (max_length=128 char) but clamp here as a safety net.
_BCRYPT_MAX_BYTES = 72

#: JWT "type" claim values. Used to prevent an access token being accepted
#: where a refresh token is expected and vice-versa.
TokenType = Literal["access", "refresh"]


# ---------------------------------------------------------------------------
# Password helpers
# ---------------------------------------------------------------------------
def hash_password(plain: str) -> str:
    """Return a bcrypt hash of ``plain`` as a UTF-8 string.

    Output format is the standard ``$2b$...`` string which encodes the cost
    factor and salt, so no separate salt column is needed.
    """
    pw_bytes = plain.encode("utf-8")[:_BCRYPT_MAX_BYTES]
    hashed = bcrypt.hashpw(pw_bytes, bcrypt.gensalt())
    return hashed.decode("utf-8")


def verify_password(plain: str, hashed: str) -> bool:
    """Constant-time check of ``plain`` against a previously stored hash.

    Returns ``False`` (never raises) if the hash is malformed so bad data
    cannot cause an unhandled 500.
    """
    try:
        pw_bytes = plain.encode("utf-8")[:_BCRYPT_MAX_BYTES]
        return bcrypt.checkpw(pw_bytes, hashed.encode("utf-8"))
    except ValueError:
        return False


# ---------------------------------------------------------------------------
# JWT helpers
# ---------------------------------------------------------------------------
def _create_token(
    subject: str,
    token_type: TokenType,
    expires_delta: timedelta,
    secret: str,
    extra_claims: dict[str, Any] | None = None,
) -> tuple[str, str, datetime]:
    """Build a signed JWT and return ``(token, jti, expires_at)``.

    - ``sub`` (subject) holds the user's UUID so downstream handlers can
      look the user up without parsing anything else.
    - ``jti`` is a unique per-token id; returned so callers can persist it
      for refresh-token revocation.
    """
    now = datetime.now(timezone.utc)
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
    """Short-lived access token (minutes). Signed with ``SECRET_KEY``."""
    return _create_token(
        subject=subject,
        token_type="access",
        expires_delta=timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES),
        secret=settings.SECRET_KEY,
    )


def create_refresh_token(subject: str) -> tuple[str, str, datetime]:
    """Long-lived refresh token (days). Signed with ``REFRESH_SECRET_KEY``."""
    return _create_token(
        subject=subject,
        token_type="refresh",
        expires_delta=timedelta(days=settings.REFRESH_TOKEN_EXPIRE_DAYS),
        secret=settings.REFRESH_SECRET_KEY,
    )


def decode_token(token: str, token_type: TokenType) -> dict[str, Any]:
    """Decode + signature-check a JWT and enforce its ``type`` claim.

    Raises ``jose.JWTError`` on expiry, bad signature, tampering, or if
    the token family (access vs refresh) does not match.
    """
    secret = (
        settings.SECRET_KEY if token_type == "access" else settings.REFRESH_SECRET_KEY
    )
    payload = jwt.decode(token, secret, algorithms=[settings.ALGORITHM])
    if payload.get("type") != token_type:
        raise JWTError("Invalid token type")
    return payload
