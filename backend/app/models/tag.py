from typing import TYPE_CHECKING

from sqlalchemy import ForeignKey, String, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.models.base import Base

if TYPE_CHECKING:
    from app.models.issue import Issue
    from app.models.project import Project


class ProjectTag(Base):
    """Project-level tag definition. Each project owns a set of reusable tags."""

    __tablename__ = "project_tags"
    __table_args__ = (
        UniqueConstraint("project_id", "name", name="uq_project_tag_name"),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    project_id: Mapped[int] = mapped_column(
        ForeignKey("projects.id", ondelete="CASCADE"), nullable=False, index=True
    )
    name: Mapped[str] = mapped_column(String(50), nullable=False)

    project: Mapped["Project"] = relationship(back_populates="tags")


class Tag(Base):
    """Per-issue tag instance, linking an issue to a project-level tag name."""

    __tablename__ = "tags"

    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(50), index=True)
    issue_id: Mapped[int] = mapped_column(
        ForeignKey("issues.id", ondelete="CASCADE"), nullable=False, index=True
    )

    issue: Mapped["Issue"] = relationship(back_populates="tags")
