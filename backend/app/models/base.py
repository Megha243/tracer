"""SQLAlchemy declarative base + shared column utilities.

Keeping ``Base``, ``TimestampMixin`` and ``GUID`` in one module avoids
circular imports between models that reference each other (e.g. User
<-> RefreshToken).
"""

from datetime import datetime
from uuid import UUID

from sqlalchemy import DateTime, func
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column
from sqlalchemy.types import CHAR, TypeDecorator


class Base(DeclarativeBase):
    """Single declarative base — all models inherit from this so Alembic
    autogenerate can see them via ``Base.metadata``."""

    pass


class TimestampMixin:
    """Adds created_at / updated_at columns, managed by the DB."""

    # server_default delegates the initial timestamp to the DB for consistency
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )
    # onupdate fires whenever SQLAlchemy issues an UPDATE
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        onupdate=func.now(),
        nullable=False,
    )


class GUID(TypeDecorator):
    """Portable UUID column stored as CHAR(36) — works on SQLite and Postgres."""

    impl = CHAR(36)
    cache_ok = True

    def process_bind_param(self, value, dialect):
        # Python -> DB: serialise UUID to its string form
        return None if value is None else str(value)

    def process_result_value(self, value, dialect):
        # DB -> Python: rehydrate the string into a UUID object
        return None if value is None else UUID(value)
