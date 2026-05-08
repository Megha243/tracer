"""Rate limiting — slowapi limiter backed by Redis, with memory fallback.

We keep the limiter in its own module so both ``main.py`` (for wiring the
middleware/exception handler) and the route modules (for the
``@limiter.limit(...)`` decorator) can import the same instance.

If ``settings.REDIS_URL`` is unset we fall back to ``memory://`` so local
development and tests work without a running Redis. In production, set
``REDIS_URL`` so limits are shared across uvicorn workers.
"""

from __future__ import annotations

import base64
import json
import logging

from slowapi import Limiter
from slowapi.util import get_remote_address
from starlette.requests import Request

from app.core.config import settings

logger = logging.getLogger(__name__)


def _storage_uri() -> str:
    """Pick a slowapi storage URI based on configuration."""
    if settings.REDIS_URL:
        return settings.REDIS_URL
    # In-memory is per-process; fine for dev / single-worker deploys.
    logger.warning(
        "REDIS_URL not set — using in-memory rate-limit storage "
        "(limits are per-process and lost on restart)"
    )
    return "memory://"


def _hybrid_key_func(request: Request) -> str:
    """Rate-limit key: use authenticated user ID when available, else IP.

    This prevents users on a shared network (same public IP) from
    exhausting each other's rate-limit quota on authenticated endpoints.
    For unauthenticated endpoints (login, register) we still fall back
    to IP-based limiting since there is no user identity yet.
    """
    # FastAPI injects `state.user_id` via auth dependencies in some flows,
    # but the most reliable source is the Authorization header JWT.
    # We do a lightweight parse here — no full validation (that's the
    # endpoint's job). If anything fails, fall back to IP.
    auth_header = request.headers.get("Authorization", "")
    if auth_header.startswith("Bearer "):
        try:
            token = auth_header[7:]
            # JWT payload is the second dot-separated segment
            payload_b64 = token.split(".")[1]
            # Add padding if needed
            padding = 4 - len(payload_b64) % 4
            if padding != 4:
                payload_b64 += "=" * padding
            payload = json.loads(base64.urlsafe_b64decode(payload_b64))
            user_id = payload.get("sub")
            if user_id:
                return f"user:{user_id}"
        except Exception:
            pass

    return get_remote_address(request)


# get_remote_address pulls from request.client.host; if the app sits behind
# a proxy you should install ProxyHeadersMiddleware so this sees the real IP.
limiter = Limiter(
    key_func=_hybrid_key_func,
    storage_uri=_storage_uri(),
    # When disabled the decorators become no-ops — handy in pytest
    enabled=settings.RATE_LIMIT_ENABLED,
    default_limits=[],
)
