"""Async SQLAlchemy engine + session factory + FastAPI dependency.

FastAPI is ASGI, so we use an async driver (aiosqlite/asyncpg) to avoid
blocking the event loop on DB calls.
"""

from collections.abc import AsyncGenerator

from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine

from app.core.config import settings


def _normalize_database_url(url: str) -> str:
    """Normalize DB URLs so deploy envs can use default Postgres strings.

    Render/managed providers often supply 'postgres://' or 'postgresql://' URLs.
    Since this app uses SQLAlchemy asyncio, we need an async driver.
    """

    if url.startswith("postgres://"):
        # Official scheme name is postgresql
        url = "postgresql://" + url[len("postgres://") :]

    if url.startswith("postgresql://"):
        return "postgresql+asyncpg://" + url[len("postgresql://") :]

    return url


# Postgres benefits from a real pool; SQLite doesn't need one.
# pool_pre_ping avoids "server closed the connection unexpectedly" after
# idle periods (common with managed PG like Supabase).
database_url = _normalize_database_url(settings.DATABASE_URL)

_engine_kwargs: dict = {"echo": False, "future": True}
if database_url.startswith("postgresql"):
    _engine_kwargs.update(
        pool_pre_ping=True,
        pool_size=5,
        max_overflow=10,
        pool_recycle=1800,  # recycle connections every 30 min
    )

# One engine (+ connection pool) per process
engine = create_async_engine(database_url, **_engine_kwargs)

# expire_on_commit=False keeps ORM objects usable after commit (required for
# returning them from routes). autoflush=False makes flushes explicit.
AsyncSessionLocal = async_sessionmaker(
    bind=engine,
    class_=AsyncSession,
    expire_on_commit=False,
    autoflush=False,
)


async def get_db() -> AsyncGenerator[AsyncSession, None]:
    """FastAPI dependency that yields one session per request."""
    async with AsyncSessionLocal() as session:
        yield session
