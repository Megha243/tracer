"""Test suite configuration.

Uses a fresh in-memory SQLite database per test so tests are fully
isolated and don't touch any developer or hosted Postgres database.
"""

import asyncio
from collections.abc import AsyncGenerator, Generator

import pytest
import pytest_asyncio
from fastapi.testclient import TestClient
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine

from app.core.database import get_db
from app.main import app
from app.models import Base

# One async engine per test — each uses its own in-memory SQLite
# StaticPool is required so the same connection is reused (in-memory DBs
# vanish when their connection closes).
TEST_DATABASE_URL = "sqlite+aiosqlite:///:memory:"


@pytest.fixture(autouse=True)
def _reset_rate_limiter():
    """Clear slowapi's per-process counters before every test.

    The limiter lives on app.state and its storage is module-level, so
    without a reset the 5/minute login limit would bleed across tests.
    """
    from app.core.rate_limit import limiter

    # Temporarily disable the rate limiter for most tests to prevent
    # state bleeding across tests when backed by external Redis.
    original_enabled = limiter.enabled
    limiter.enabled = False
    yield
    limiter.enabled = original_enabled


@pytest.fixture(scope="session")
def event_loop() -> Generator[asyncio.AbstractEventLoop, None, None]:
    """Session-scoped event loop so async fixtures can share it."""
    loop = asyncio.new_event_loop()
    yield loop
    loop.close()


@pytest_asyncio.fixture()
async def test_engine():
    """Fresh engine + schema for every test."""
    from sqlalchemy.pool import StaticPool

    engine = create_async_engine(
        TEST_DATABASE_URL,
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    # Create all tables from ORM metadata (no Alembic needed for tests)
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    yield engine
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.drop_all)
    await engine.dispose()


@pytest_asyncio.fixture()
async def db_session(test_engine) -> AsyncGenerator[AsyncSession, None]:
    """AsyncSession bound to the per-test engine."""
    TestingSessionLocal = async_sessionmaker(
        bind=test_engine, class_=AsyncSession, expire_on_commit=False, autoflush=False
    )
    async with TestingSessionLocal() as session:
        yield session


@pytest.fixture()
def client(test_engine) -> Generator[TestClient, None, None]:
    """TestClient with get_db overridden to use the per-test engine."""
    TestingSessionLocal = async_sessionmaker(
        bind=test_engine, class_=AsyncSession, expire_on_commit=False, autoflush=False
    )

    async def override_get_db() -> AsyncGenerator[AsyncSession, None]:
        async with TestingSessionLocal() as session:
            yield session

    app.dependency_overrides[get_db] = override_get_db
    with TestClient(app) as c:
        # Set a CSRF token cookie+header so mutating requests pass CSRF checks
        csrf_token = "test-csrf-token"
        c.cookies.set("csrf_token", csrf_token)
        c.headers["X-CSRF-Token"] = csrf_token
        yield c
    app.dependency_overrides.clear()


# ---------- Convenience fixtures ----------


@pytest.fixture()
def user_payload() -> dict:
    """Valid registration payload."""
    return {
        "email": "alice@example.com",
        "username": "alice",
        "password": "SuperSecret1!",
    }


@pytest.fixture()
def registered_user(client: TestClient, user_payload: dict) -> dict:
    """Registers a user and returns the API response body."""
    r = client.post("/api/v1/auth/register", json=user_payload)
    assert r.status_code == 201, r.text
    return r.json()


@pytest.fixture()
def verified_user(client: TestClient, registered_user: dict) -> dict:
    """Marks the registered user as verified for tests that require login."""
    from uuid import UUID

    from app.repositories.user import UserRepository

    user_id = UUID(registered_user["id"])

    async def _verify():
        # Use the same override_get_db we install for the TestClient
        override_get_db = client.app.dependency_overrides[get_db]  # type: ignore[attr-defined]
        async for db in override_get_db():
            user = await UserRepository(db).get_by_id(user_id)
            assert user is not None
            user.is_verified = True
            await UserRepository(db).update(user=user)
            break

    import anyio

    anyio.run(_verify)
    return registered_user


@pytest.fixture()
def auth_tokens(client: TestClient, verified_user: dict, user_payload: dict) -> dict:
    """Logs in the registered user and returns the token pair.

    The login endpoint also sets auth cookies; we clear them on the client
    so subsequent header-based tests are not accidentally authenticated
    via the cookie jar.
    """
    _ = verified_user
    r = client.post(
        "/api/v1/auth/login",
        data={"username": user_payload["email"], "password": user_payload["password"]},
    )
    assert r.status_code == 200, r.text
    tokens = r.json()
    # Forget cookies so callers relying on header-only auth work as expected
    client.cookies.clear()
    # Re-set CSRF token after clearing cookies
    client.cookies.set("csrf_token", "test-csrf-token")
    return tokens
