from datetime import datetime
from typing import Any
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, model_validator
from sqlalchemy import inspect as sa_inspect


class CommentBase(BaseModel):
    body: str = Field(min_length=1)


class CommentCreate(CommentBase):
    parent_id: int | None = None


class CommentUpdate(BaseModel):
    body: str = Field(min_length=1)


class CommentRead(CommentBase):
    model_config = ConfigDict(from_attributes=True)

    id: int
    issue_id: int
    author_id: UUID | None
    parent_id: int | None = None
    author_name: str | None = None
    created_at: datetime
    updated_at: datetime

    @model_validator(mode="wrap")
    @classmethod
    def _resolve_author_name(cls, data: Any, handler: Any) -> "CommentRead":
        author_name = None
        if hasattr(data, "__class__") and hasattr(data.__class__, "__mapper__"):
            state = sa_inspect(data)
            obj_dict = state.dict
            if "author" in obj_dict and obj_dict["author"] is not None:
                author_name = obj_dict["author"].username
        instance = handler(data)
        instance.author_name = author_name
        return instance
