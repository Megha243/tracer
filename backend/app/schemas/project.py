"""Pydantic schemas for projects."""

from datetime import datetime
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field


class ProjectMemberRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    user_id: UUID
    username: str | None = None
    added_at: datetime
    is_owner: bool = False


class ProjectCreate(BaseModel):
    title: str = Field(min_length=1, max_length=200)
    description: str | None = None
    member_emails: list[str] = Field(default_factory=list)


class ProjectUpdate(BaseModel):
    title: str | None = Field(default=None, min_length=1, max_length=200)
    description: str | None = None


class ProjectRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    title: str
    description: str | None = None
    created_by: UUID
    created_at: datetime
    updated_at: datetime
    members: list[ProjectMemberRead] = Field(default_factory=list)
    issue_count: int = 0
    is_pinned: bool = False


class AddMemberRequest(BaseModel):
    email: str


class RemoveMemberRequest(BaseModel):
    user_id: UUID
