"""
Async data-access layer for the ``User`` model.

A *repository* is a thin, testable wrapper around SQLAlchemy queries.
It has exactly one job: translate method calls into SQL and ORM objects.

Why a separate layer?
- Keeps routes and services free of query gymnastics.
- Makes swapping the persistence backend (e.g. Postgres -> Mongo) easier.
- Encourages consistent patterns (every repo takes an ``AsyncSession``).
"""

from uuid import UUID

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.user import User


class UserRepository:
    """Async CRUD operations for the ``users`` table."""

    def __init__(self, db: AsyncSession) -> None:
        """Store the per-request session provided by the ``get_db`` dependency."""
        self.db = db

    # ----- Read helpers -------------------------------------------------

    async def get_by_id(self, user_id: UUID) -> User | None:
        """Fetch a user by primary key, or ``None`` if not found.

        ``AsyncSession.get`` uses the identity map / primary-key cache, so
        repeated lookups in the same transaction are essentially free.
        """
        return await self.db.get(User, user_id)

    async def get_by_email(self, email: str) -> User | None:
        """Fetch a user whose email matches exactly (case-sensitive).

        Email uniqueness is enforced at the DB level via a unique index.
        """
        stmt = select(User).where(User.email == email)
        return (await self.db.execute(stmt)).scalar_one_or_none()

    async def get_by_username(self, username: str) -> User | None:
        """Fetch a user by unique username, or ``None``."""
        stmt = select(User).where(User.username == username)
        return (await self.db.execute(stmt)).scalar_one_or_none()

    # ----- Write helpers ------------------------------------------------

    async def create(
        self,
        *,
        email: str,
        username: str,
        hashed_password: str,
    ) -> User:
        """Insert a new user row and return the fully-populated ORM object.

        ``db.refresh`` re-fetches server-generated columns (``id``,
        ``created_at``, ...) so the caller receives the canonical state.
        """
        user = User(email=email, username=username, hashed_password=hashed_password)
        self.db.add(user)
        await self.db.commit()
        await self.db.refresh(user)
        return user
