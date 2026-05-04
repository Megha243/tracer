"""Pydantic schemas for project invitations."""

from datetime import datetime
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field


class InvitationCreate(BaseModel):
    email: str = Field(..., description="Email of the user to invite")


class InvitationRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    project_id: int
    invitee_email: str
    invitee_id: UUID | None = None
    invited_by: UUID
    inviter_name: str | None = None
    project_title: str | None = None
    token: str
    status: str
    created_at: datetime
    resolved_at: datetime | None = None
