"""
RefreshToken ORM model.

Stores one row per refresh token ever issued to a user. We store a
SHA-256 hash of the JWT string (not the JWT itself) so that a database
leak does not hand attackers usable tokens.

Rows are never hard-deleted on logout; they are flagged ``revoked=True``.
This keeps an audit trail and makes rotation / reuse-detection possible.
"""

from __future__ import annotations

from datetime import datetime
from typing import TYPE_CHECKING
from uuid import UUID, uuid4

from sqlalchemy import Boolean, DateTime, ForeignKey, String
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.models.base import GUID, Base, TimestampMixin

if TYPE_CHECKING:
    # Import only for static type checking to avoid circular imports.
    from app.models.user import User


class RefreshToken(Base, TimestampMixin):
    """A single refresh-token record tied to its owning user."""

    __tablename__ = "refresh_tokens"

    #: UUID primary key.
    id: Mapped[UUID] = mapped_column(GUID, primary_key=True, default=uuid4)

    #: Owning user. ``ondelete="CASCADE"`` ensures DB integrity if a user row
    #: is removed outside the ORM; the ORM side is handled by ``cascade``.
    user_id: Mapped[UUID] = mapped_column(
        GUID,
        ForeignKey("users.id", ondelete="CASCADE"),
        index=True,
        nullable=False,
    )

    #: SHA-256 hex digest (64 chars) of the JWT string. Indexed & unique so we
    #: can look tokens up in O(log n) and prevent duplicates.
    token_hash: Mapped[str] = mapped_column(
        String(128), unique=True, index=True, nullable=False
    )

    #: Absolute expiry of the refresh token. Cheap filter during validation.
    expires_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False
    )

    #: True once the token has been used (rotated) or explicitly logged out.
    revoked: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)

    #: ORM back-reference; see ``User.refresh_tokens``.
    user: Mapped["User"] = relationship(back_populates="refresh_tokens")
