"""Async data access for User — thin CRUD wrapper around SQLAlchemy."""

from uuid import UUID

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.user import User


class UserRepository:
    """Async CRUD operations for the users table."""

    def __init__(self, db: AsyncSession) -> None:
        self.db = db

    async def get_by_id(self, user_id: UUID) -> User | None:
        """PK lookup — uses session identity map so repeats are free."""
        return await self.db.get(User, user_id)

    async def get_by_email(self, email: str) -> User | None:
        """Exact match on unique email index."""
        stmt = select(User).where(User.email == email)
        return (await self.db.execute(stmt)).scalar_one_or_none()

    async def get_by_username(self, username: str) -> User | None:
        """Exact match on unique username index."""
        stmt = select(User).where(User.username == username)
        return (await self.db.execute(stmt)).scalar_one_or_none()

    async def create(self, *, email: str, username: str, hashed_password: str) -> User:
        """Insert a user and return the fully-populated ORM object."""
        user = User(email=email, username=username, hashed_password=hashed_password)
        self.db.add(user)
        await self.db.commit()
        # refresh re-fetches server-generated columns (id, timestamps)
        await self.db.refresh(user)
        return user

    async def list_all(self) -> list[User]:
        """Return all active users, ordered by username."""
        stmt = select(User).where(User.is_active.is_(True)).order_by(User.username)
        result = await self.db.execute(stmt)
        return list(result.scalars().all())

    async def update(self, *, user: User) -> User:
        """Persist in-place changes on a user."""
        await self.db.commit()
        await self.db.refresh(user)
        return user
