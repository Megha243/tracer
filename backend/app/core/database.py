"""Async SQLAlchemy engine + session factory + FastAPI dependency.

FastAPI is ASGI, so we use an async driver (aiosqlite/asyncpg) to avoid
blocking the event loop on DB calls.
"""

from typing import AsyncGenerator

from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine

from app.core.config import settings


# One engine (+ connection pool) per process
engine = create_async_engine(settings.DATABASE_URL, echo=False, future=True)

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
