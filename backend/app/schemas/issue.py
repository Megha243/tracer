from datetime import datetime
from typing import Any
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, model_validator

from app.models.issue import IssuePriority, IssueStatus
from app.schemas.comment import CommentRead
from app.schemas.tag import TagRead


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
    assignee_id: UUID


class IssueUpdate(BaseModel):
    title: str | None = Field(default=None, min_length=1, max_length=200)
    description: str | None = None
    status: IssueStatus | None = None
    priority: IssuePriority | None = None
    assignee_id: UUID | None = None


class IssueRead(IssueBase):
    model_config = ConfigDict(from_attributes=True)

    id: int
    created_by: UUID
    created_at: datetime
    updated_at: datetime
    tags: list[TagRead] = Field(default_factory=list)
    comments: list[CommentRead] = Field(default_factory=list)
    creator_name: str | None = None
    assignee_name: str | None = None

    @model_validator(mode="wrap")
    @classmethod
    def _resolve_user_names(cls, data: Any, handler: Any) -> "IssueRead":
        # When from_attributes=True, data is the ORM object
        creator_name = None
        assignee_name = None
        if hasattr(data, "creator") and data.creator is not None:
            creator_name = data.creator.username
        if hasattr(data, "assignee") and data.assignee is not None:
            assignee_name = data.assignee.username
        instance = handler(data)
        instance.creator_name = creator_name
        instance.assignee_name = assignee_name
        return instance
