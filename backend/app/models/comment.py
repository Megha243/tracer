from __future__ import annotations

import datetime
from typing import TYPE_CHECKING
from uuid import UUID

from sqlalchemy import DateTime, ForeignKey, Integer, Text, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.models.base import GUID, Base

if TYPE_CHECKING:
    from app.models.issue import Issue
    from app.models.user import User


class Comment(Base):
    __tablename__ = "comments"

    id: Mapped[int] = mapped_column(primary_key=True)
    body: Mapped[str] = mapped_column(Text, nullable=False)
    issue_id: Mapped[int] = mapped_column(ForeignKey("issues.id", ondelete="CASCADE"), index=True)
    author_id: Mapped[UUID | None] = mapped_column(
        GUID, ForeignKey("users.id", ondelete="SET NULL"),
    )

    # Nested comments — self-referential FK
    parent_id: Mapped[int | None] = mapped_column(
        Integer,
        ForeignKey("comments.id", ondelete="CASCADE"),
        nullable=True,
        default=None,
    )

    created_at: Mapped[datetime.datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )
    updated_at: Mapped[datetime.datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        onupdate=func.now(),
    )

    # Relationships
    author: Mapped[User] = relationship("User", back_populates="comments", lazy="joined")
    issue: Mapped[Issue] = relationship("Issue", back_populates="comments", lazy="noload")

    # Self-referential relationships for nesting — set to noload to prevent
    # recursive lazy-loading outside async context (MissingGreenlet).
    # The API returns a flat list; the frontend builds the tree via parent_id.
    replies: Mapped[list[Comment]] = relationship(
        "Comment",
        back_populates="parent",
        cascade="all, delete-orphan",
        lazy="noload",
    )
    parent: Mapped[Comment | None] = relationship(
        "Comment",
        back_populates="replies",
        remote_side="Comment.id",
        lazy="noload",
    )

    @property
    def author_name(self) -> str | None:
        """Expose author username for serialization."""
        return self.author.username if self.author else None
