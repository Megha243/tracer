from datetime import datetime
from enum import Enum
from typing import Any
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, model_validator
from sqlalchemy import inspect as sa_inspect

from app.models.issue import IssuePriority, IssueStatus
from app.schemas.comment import CommentBrief
from app.schemas.tag import TagRead


class _Unset(Enum):
    """Sentinel to distinguish 'field not provided' from 'set to None'."""
    UNSET = "UNSET"


UNSET = _Unset.UNSET


class IssueBase(BaseModel):
    title: str = Field(min_length=1, max_length=200)
    description: str | None = None
    status: IssueStatus = IssueStatus.OPEN
    priority: IssuePriority = IssuePriority.MEDIUM
    assignee_id: UUID | None = None


class IssueCreate(BaseModel):
    title: str = Field(min_length=1, max_length=200)
    description: str = Field(min_length=1)
    status: IssueStatus = IssueStatus.OPEN
    priority: IssuePriority = IssuePriority.MEDIUM
    assignee_id: UUID | None = None
    project_id: int | None = None
    tags: list[str] = Field(default_factory=list)


class IssueUpdate(BaseModel):
    title: str | None = Field(default=None, min_length=1, max_length=200)
    description: str | None | _Unset = UNSET
    status: IssueStatus | None = None
    priority: IssuePriority | None = None
    assignee_id: UUID | None | _Unset = UNSET
    tags: list[str] | None = None


class IssueRead(IssueBase):
    model_config = ConfigDict(from_attributes=True)

    id: int
    created_by: UUID
    project_id: int | None = None
    created_at: datetime
    updated_at: datetime
    tags: list[TagRead] = Field(default_factory=list)
    comments: list[CommentBrief] = Field(default_factory=list)
    creator_name: str | None = None
    assignee_name: str | None = None

    @model_validator(mode="wrap")
    @classmethod
    def _resolve_user_names(cls, data: Any, handler: Any) -> "IssueRead":
        creator_name = None
        assignee_name = None
        # Check the ORM instance dict directly to avoid triggering lazy loads
        if hasattr(data, "__class__") and hasattr(data.__class__, "__mapper__"):
            state = sa_inspect(data)
            obj_dict = state.dict
            if "creator" in obj_dict and obj_dict["creator"] is not None:
                creator_name = obj_dict["creator"].username
            if "assignee" in obj_dict and obj_dict["assignee"] is not None:
                assignee_name = obj_dict["assignee"].username
        instance = handler(data)
        instance.creator_name = creator_name
        instance.assignee_name = assignee_name
        return instance


class PaginatedIssueList(BaseModel):
    """Paginated response wrapper for issue listings."""

    items: list[IssueRead]
    total: int
    offset: int
    limit: int
