"""
SQLAlchemy declarative base and shared column utilities.

This module defines:
- ``Base``: the single DeclarativeBase all ORM models inherit from. Alembic's
  autogenerate reads ``Base.metadata`` to know which tables/columns should exist.
- ``TimestampMixin``: adds ``created_at`` / ``updated_at`` columns to any model.
- ``GUID``: a portable UUID column type that stores UUIDs as 36-char strings
  so the same code works on SQLite (dev) and PostgreSQL (prod) without change.

Keeping these shared primitives in one module avoids circular imports between
models that reference each other (e.g. ``User`` <-> ``RefreshToken``).
"""

from datetime import datetime
from uuid import UUID

from sqlalchemy import DateTime, func
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column
from sqlalchemy.types import CHAR, TypeDecorator


class Base(DeclarativeBase):
    """Single declarative base used by every ORM model in the project.

    All models must inherit from this class so that Alembic's autogenerate
    can see them via ``Base.metadata`` when producing migration scripts.
    """

    pass


class TimestampMixin:
    """Mixin that adds ``created_at`` and ``updated_at`` columns.

    - ``server_default=func.now()`` delegates the initial timestamp to the
      database engine, ensuring consistency even if multiple app servers
      have slightly different clocks.
    - ``onupdate=func.now()`` updates ``updated_at`` automatically on any
      UPDATE statement issued through SQLAlchemy.
    """

    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        nullable=False,
        doc="Timestamp (UTC) when the row was first inserted.",
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        onupdate=func.now(),
        nullable=False,
        doc="Timestamp (UTC) automatically updated whenever the row changes.",
    )


class GUID(TypeDecorator):
    """Platform-independent UUID column type.

    Stores values as ``CHAR(36)`` which is supported by every SQL dialect.
    On read, returns a ``uuid.UUID`` object; on write, serialises the UUID
    to its canonical string form.

    If we later move to PostgreSQL and want native UUID storage, we can
    swap ``impl`` with ``postgresql.UUID`` without touching model code.
    """

    impl = CHAR(36)
    cache_ok = True  # tells SQLAlchemy this type is safe for statement caching

    def process_bind_param(self, value, dialect):
        """Called when Python -> DB. Convert UUID -> str for storage."""
        return None if value is None else str(value)

    def process_result_value(self, value, dialect):
        """Called when DB -> Python. Convert stored string -> UUID."""
        return None if value is None else UUID(value)
