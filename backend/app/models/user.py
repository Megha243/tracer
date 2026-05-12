"""User ORM model. Owns one-to-many RefreshToken rows."""

from __future__ import annotations

from enum import StrEnum
from typing import TYPE_CHECKING
from uuid import UUID, uuid4

from sqlalchemy import Boolean, String
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.models.base import GUID, Base, TimestampMixin

# TYPE_CHECKING avoids a runtime circular import while keeping type hints
if TYPE_CHECKING:
    from app.models.comment import Comment
    from app.models.issue import Issue
    from app.models.project import Project
    from app.models.refresh_token import RefreshToken


class UserRole(StrEnum):
    OWNER = "owner"
    DEV = "dev"


class User(Base, TimestampMixin):
    """Application user account."""

    __tablename__ = "users"

    # UUID PK so IDs are safe to expose in URLs/tokens (no enumeration leak)
    id: Mapped[UUID] = mapped_column(GUID, primary_key=True, default=uuid4)
    email: Mapped[str] = mapped_column(String(255), unique=True, index=True, nullable=False)
    username: Mapped[str] = mapped_column(String(50), unique=True, index=True, nullable=False)
    # bcrypt hash — never expose in API responses
    hashed_password: Mapped[str] = mapped_column(String(255), nullable=False)
    # Soft-disable flag: denies login without losing FK-linked data
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    # Reserved for future email verification flow
    is_verified: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    # Role-based access: "owner" can manage all issues; "dev" can only manage their own
    role: Mapped[str] = mapped_column(
        String(20), default=UserRole.DEV.value, nullable=False
    )

    # cascade delete-orphan wipes sessions when the user is removed
    refresh_tokens: Mapped[list[RefreshToken]] = relationship(
        back_populates="user",
        cascade="all, delete-orphan",
    )
    # Issues where this user is the assignee (FK ondelete=SET NULL -> survives user delete)
    assigned_issues: Mapped[list[Issue]] = relationship(
        back_populates="assignee",
        foreign_keys="Issue.assignee_id",
    )
    # Issues this user authored (FK ondelete=RESTRICT -> cannot delete user while they own issues)
    created_issues: Mapped[list[Issue]] = relationship(
        back_populates="creator",
        foreign_keys="Issue.created_by",
    )
    # Comments this user authored (FK ondelete=SET NULL)
    comments: Mapped[list[Comment]] = relationship(back_populates="author")
    # Projects this user created/owns (FK Project.created_by)
    owned_projects: Mapped[list[Project]] = relationship(
        back_populates="creator",
        foreign_keys="Project.created_by",
    )
