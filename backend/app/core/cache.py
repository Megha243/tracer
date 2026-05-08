"""Lightweight Redis-backed response cache.

When ``REDIS_URL`` is configured, results are cached as JSON strings in
Redis with a configurable TTL.  When Redis is unavailable or unset, every
call is a cache miss so the app still works — just without caching.

Usage in a service::

    from app.core.cache import cache_get, cache_set, cache_invalidate

    data = await cache_get("issues:list:hash")
    if data is None:
        data = ...  # expensive DB query
        await cache_set("issues:list:hash", data, ttl=60)

    # After a write operation:
    await cache_invalidate("issues:*")
"""

from __future__ import annotations

import asyncio
import hashlib
import json
import logging
from typing import Any

from app.core.config import settings

logger = logging.getLogger(__name__)

# Lazy-initialised Redis connection (None until first use)
_redis: Any = None
_redis_checked = False
_init_lock = asyncio.Lock()


async def _get_redis():
    """Return a Redis client or *None* if unavailable."""
    global _redis, _redis_checked
    if _redis_checked:
        return _redis
    async with _init_lock:
        if _redis_checked:
            return _redis

        if not settings.REDIS_URL:
            logger.info("REDIS_URL not set — response caching disabled")
            _redis_checked = True
            return None

        try:
            import redis.asyncio as aioredis

            _redis = aioredis.from_url(
                settings.REDIS_URL,
                decode_responses=True,
                socket_connect_timeout=2,
            )
            await _redis.ping()
            logger.info("Redis cache connected at %s", settings.REDIS_URL)
        except Exception:
            logger.warning(
                "Could not connect to Redis — caching disabled",
                exc_info=True,
            )
            _redis = None
        _redis_checked = True
    return _redis


def make_cache_key(prefix: str, **params: Any) -> str:
    """Build a deterministic cache key from a prefix + keyword args."""
    raw = json.dumps(params, sort_keys=True, default=str)
    digest = hashlib.sha256(raw.encode()).hexdigest()[:16]
    return f"tracer:{prefix}:{digest}"


async def cache_get(key: str) -> Any | None:
    """Return cached value (decoded JSON) or *None* on miss."""
    r = await _get_redis()
    if r is None:
        return None
    try:
        raw = await r.get(key)
        if raw is not None:
            return json.loads(raw)
    except Exception:
        logger.debug("Cache GET failed for %s", key, exc_info=True)
    return None


async def cache_set(
    key: str, value: Any, *, ttl: int = 60
) -> None:
    """Store *value* as JSON in Redis with a TTL (seconds)."""
    r = await _get_redis()
    if r is None:
        return
    try:
        raw = json.dumps(value, default=str)
        await r.set(key, raw, ex=ttl)
    except Exception:
        logger.debug("Cache SET failed for %s", key, exc_info=True)


async def cache_invalidate(pattern: str) -> None:
    """Delete all keys matching *pattern* (e.g. ``tracer:issues:*``).

    Uses SCAN to avoid blocking Redis on large key spaces.
    """
    r = await _get_redis()
    if r is None:
        return
    try:
        cursor: int | str = 0
        while True:
            cursor, keys = await r.scan(
                cursor=cursor, match=pattern, count=100
            )
            if keys:
                await r.delete(*keys)
            if str(cursor) == "0":
                break
    except Exception:
        logger.debug(
            "Cache INVALIDATE failed for %s", pattern, exc_info=True
        )
