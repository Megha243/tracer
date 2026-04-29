from __future__ import annotations

import datetime

from pydantic import BaseModel, Field


class CommentCreate(BaseModel):
    body: str = Field(..., min_length=1)
    parent_id: int | None = Field(None, description="ID of parent comment for nested replies")


class CommentUpdate(BaseModel):
    body: str = Field(..., min_length=1)


class CommentRead(BaseModel):
    id: int
    body: str
    issue_id: int
    author_id: int | None
    parent_id: int | None
    author_name: str | None = None
    created_at: datetime.datetime
    updated_at: datetime.datetime
    replies: list[CommentRead] = []  # nested replies

    model_config = {"from_attributes": True}


# Required for self-referential model rebuild
CommentRead.model_rebuild()
