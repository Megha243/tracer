"""Expose all models so Alembic can discover them via Base.metadata."""

from app.models.base import Base
from app.models.comment import Comment
from app.models.email_token import EmailToken
from app.models.invitation import ProjectInvitation
from app.models.issue import Issue, IssuePriority, IssueStatus
from app.models.project import PinnedProject, Project, ProjectMember
from app.models.refresh_token import RefreshToken
from app.models.tag import ProjectTag, issue_tags
from app.models.user import User

__all__ = [
    "Base",
    "Comment",
    "EmailToken",
    "Issue",
    "IssuePriority",
    "IssueStatus",
    "PinnedProject",
    "Project",
    "ProjectInvitation",
    "ProjectMember",
    "ProjectTag",
    "RefreshToken",
    "User",
    "issue_tags",
]
