"""
Async SQLAlchemy engine + session factory + FastAPI dependency.
Why async:
- FastAPI is ASGI; using an async driver (aiosqlite/asyncpg) avoids blocking
  the event loop on every DB call.
"""

from typing import AsyncGenerator
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine
from app.core.config import settings

# Create the async engine once per process.
# echo=False keeps logs clean; flip to True when debugging SQL.

engine = create_async_engine(settings.DATABASE_URL, echo=False, future=True)

# Session factory: expire_on_commit=False so objects stay usable after commit
# (important for returning ORM objects from endpoints).

AsyncSessionLocal = async_sessionmaker(
    bind=engine,
    class_=AsyncSession,
    expire_on_commit=False,
    autoflush=False,
)

async def get_db() -> AsyncGenerator[AsyncSession, None]:
    """FastAPI dependency that yields a session and guarantees cleanup."""
    async with AsyncSessionLocal() as session:
        yield session