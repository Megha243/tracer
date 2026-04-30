"""Tests for Redis cache helper (app.core.cache).

Strategy: Mock the redis client to validate cache_get/cache_set/cache_invalidate
logic without needing a real Redis instance.
"""
from __future__ import annotations

import json
from unittest.mock import AsyncMock, patch

import pytest

from app.core.cache import cache_get, cache_invalidate, cache_set, make_cache_key


class TestMakeCacheKey:
    def test_deterministic_for_same_params(self) -> None:
        key1 = make_cache_key("issues", status="open", page=1)
        key2 = make_cache_key("issues", status="open", page=1)
        assert key1 == key2

    def test_different_params_produce_different_keys(self) -> None:
        key1 = make_cache_key("issues", status="open")
        key2 = make_cache_key("issues", status="closed")
        assert key1 != key2

    def test_prefix_is_included(self) -> None:
        key = make_cache_key("issues", id=1)
        assert key.startswith("tracer:issues:")

    def test_different_prefix_different_key(self) -> None:
        key1 = make_cache_key("issues", id=1)
        key2 = make_cache_key("projects", id=1)
        assert key1 != key2


class TestCacheGet:
    @pytest.mark.asyncio
    async def test_returns_none_when_redis_unavailable(self) -> None:
        with patch("app.core.cache._get_redis", new_callable=AsyncMock, return_value=None):
            result = await cache_get("some:key")
        assert result is None

    @pytest.mark.asyncio
    async def test_returns_none_on_cache_miss(self) -> None:
        mock_redis = AsyncMock()
        mock_redis.get = AsyncMock(return_value=None)
        with patch("app.core.cache._get_redis", new_callable=AsyncMock, return_value=mock_redis):
            result = await cache_get("missing:key")
        assert result is None

    @pytest.mark.asyncio
    async def test_returns_deserialized_value_on_hit(self) -> None:
        cached_data = {"id": 1, "title": "Bug"}
        mock_redis = AsyncMock()
        mock_redis.get = AsyncMock(return_value=json.dumps(cached_data))
        with patch("app.core.cache._get_redis", new_callable=AsyncMock, return_value=mock_redis):
            result = await cache_get("issues:1")
        assert result == cached_data

    @pytest.mark.asyncio
    async def test_returns_none_on_redis_exception(self) -> None:
        mock_redis = AsyncMock()
        mock_redis.get = AsyncMock(side_effect=Exception("connection lost"))
        with patch("app.core.cache._get_redis", new_callable=AsyncMock, return_value=mock_redis):
            result = await cache_get("issues:1")
        assert result is None


class TestCacheSet:
    @pytest.mark.asyncio
    async def test_stores_json_with_ttl(self) -> None:
        mock_redis = AsyncMock()
        mock_redis.set = AsyncMock()
        data = {"id": 1, "title": "Bug"}
        with patch("app.core.cache._get_redis", new_callable=AsyncMock, return_value=mock_redis):
            await cache_set("issues:1", data, ttl=120)
        mock_redis.set.assert_awaited_once_with("issues:1", json.dumps(data, default=str), ex=120)

    @pytest.mark.asyncio
    async def test_noop_when_redis_unavailable(self) -> None:
        with patch("app.core.cache._get_redis", new_callable=AsyncMock, return_value=None):
            # Should not raise
            await cache_set("issues:1", {"data": True}, ttl=60)

    @pytest.mark.asyncio
    async def test_swallows_redis_exception(self) -> None:
        mock_redis = AsyncMock()
        mock_redis.set = AsyncMock(side_effect=Exception("write failed"))
        with patch("app.core.cache._get_redis", new_callable=AsyncMock, return_value=mock_redis):
            # Should not raise
            await cache_set("issues:1", {"data": True}, ttl=60)


class TestCacheInvalidate:
    @pytest.mark.asyncio
    async def test_deletes_matching_keys(self) -> None:
        mock_redis = AsyncMock()
        mock_redis.scan = AsyncMock(return_value=(0, ["tracer:issues:abc", "tracer:issues:def"]))
        mock_redis.delete = AsyncMock()
        with patch("app.core.cache._get_redis", new_callable=AsyncMock, return_value=mock_redis):
            await cache_invalidate("tracer:issues:*")
        mock_redis.delete.assert_awaited_once_with("tracer:issues:abc", "tracer:issues:def")

    @pytest.mark.asyncio
    async def test_noop_when_redis_unavailable(self) -> None:
        with patch("app.core.cache._get_redis", new_callable=AsyncMock, return_value=None):
            await cache_invalidate("tracer:issues:*")

    @pytest.mark.asyncio
    async def test_handles_no_matching_keys(self) -> None:
        mock_redis = AsyncMock()
        mock_redis.scan = AsyncMock(return_value=(0, []))
        mock_redis.delete = AsyncMock()
        with patch("app.core.cache._get_redis", new_callable=AsyncMock, return_value=mock_redis):
            await cache_invalidate("tracer:nothing:*")
        mock_redis.delete.assert_not_awaited()

    @pytest.mark.asyncio
    async def test_swallows_redis_exception(self) -> None:
        mock_redis = AsyncMock()
        mock_redis.scan = AsyncMock(side_effect=Exception("scan failed"))
        with patch("app.core.cache._get_redis", new_callable=AsyncMock, return_value=mock_redis):
            await cache_invalidate("tracer:issues:*")
