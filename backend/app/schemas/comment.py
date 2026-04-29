from __future__ import annotations

import datetime
from uuid import UUID

from pydantic import BaseModel, Field


class CommentCreate(BaseModel):
    body: str = Field(..., min_length=1)
    parent_id: int | None = Field(None, description="ID of parent comment for nested replies")


class CommentUpdate(BaseModel):
    body: str = Field(..., min_length=1)


class CommentRead(BaseModel):
    """Flat comment — the frontend builds the nested tree using parent_id."""

    id: int
    body: str
    issue_id: int
    author_id: UUID | None
    parent_id: int | None = None
    author_name: str | None = None
    created_at: datetime.datetime
    updated_at: datetime.datetime

    model_config = {"from_attributes": True}


# Alias used by IssueRead to avoid pulling in the recursive replies field
CommentBrief = CommentRead
