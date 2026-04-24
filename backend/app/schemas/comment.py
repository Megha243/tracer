from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field


class CommentBase(BaseModel):
    body: str = Field(min_length=1)


class CommentCreate(CommentBase):
    pass


class CommentRead(CommentBase):
    model_config = ConfigDict(from_attributes=True)

    id: int
    issue_id: int
    author_id: int | None
    created_at: datetime
    updated_at: datetime
