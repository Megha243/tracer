"""
User ORM model.

Represents an application account. One ``User`` may own many
``RefreshToken`` rows (one per active session / device).

Security-relevant columns:
- ``hashed_password``: NEVER stores plaintext; bcrypt hash only.
- ``is_active``:       soft-disable flag (login denied if False).
- ``is_verified``:     reserved for future email verification flow.
"""

from __future__ import annotations

from typing import TYPE_CHECKING
from uuid import UUID, uuid4

from sqlalchemy import Boolean, String
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.models.base import GUID, Base, TimestampMixin

# TYPE_CHECKING block avoids a runtime circular import between User and
# RefreshToken while still giving type checkers the symbol for annotations.
if TYPE_CHECKING:
    from app.models.refresh_token import RefreshToken


class User(Base, TimestampMixin):
    """Application user / account.

    Primary key is a UUID so IDs can be safely exposed in URLs and tokens
    without leaking creation order or row count.
    """

    __tablename__ = "users"

    #: UUID primary key, generated client-side via ``uuid4`` default.
    id: Mapped[UUID] = mapped_column(GUID, primary_key=True, default=uuid4)

    #: Unique, indexed email used as the login identifier.
    email: Mapped[str] = mapped_column(
        String(255), unique=True, index=True, nullable=False
    )

    #: Unique, indexed display handle (alphanumeric + underscore).
    username: Mapped[str] = mapped_column(
        String(50), unique=True, index=True, nullable=False
    )

    #: Bcrypt hash of the user's password. Never expose in responses.
    hashed_password: Mapped[str] = mapped_column(String(255), nullable=False)

    #: Disable a user without deleting rows (keeps FK integrity intact).
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)

    #: Flag flipped by a future email-verification workflow.
    is_verified: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)

    #: All refresh tokens ever issued to this user. ``cascade="all, delete-orphan"``
    #: means deleting the user wipes their session rows automatically.
    refresh_tokens: Mapped[list["RefreshToken"]] = relationship(
        back_populates="user",
        cascade="all, delete-orphan",
    )
