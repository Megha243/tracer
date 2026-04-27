"""Rate limiting — slowapi limiter backed by Redis, with memory fallback.

We keep the limiter in its own module so both ``main.py`` (for wiring the
middleware/exception handler) and the route modules (for the
``@limiter.limit(...)`` decorator) can import the same instance.

If ``settings.REDIS_URL`` is unset we fall back to ``memory://`` so local
development and tests work without a running Redis. In production, set
``REDIS_URL`` so limits are shared across uvicorn workers.
"""

from __future__ import annotations

import logging

from slowapi import Limiter
from slowapi.util import get_remote_address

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


# get_remote_address pulls from request.client.host; if the app sits behind
# a proxy you should install ProxyHeadersMiddleware so this sees the real IP.
limiter = Limiter(
    key_func=get_remote_address,
    storage_uri=_storage_uri(),
    # When disabled the decorators become no-ops — handy in pytest
    enabled=settings.RATE_LIMIT_ENABLED,
    # Always read the live settings value so tests that flip the flag work
    default_limits=[],
)
