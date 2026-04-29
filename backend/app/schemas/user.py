"""Pydantic schemas for the User resource — the API contract (DTOs)."""

from datetime import datetime
from uuid import UUID

from pydantic import BaseModel, ConfigDict, EmailStr, Field

from app.models.user import UserRole


class UserBase(BaseModel):
    """Fields shared by request and response schemas."""

    # EmailStr uses email-validator under the hood to reject malformed input
    email: EmailStr
    username: str = Field(
        min_length=3,
        max_length=50,
        pattern=r"^[a-zA-Z0-9_]+$",
        description="3-50 chars, alphanumeric + underscores only.",
    )


class UserCreate(UserBase):
    """POST /auth/register payload."""

    # Plaintext over TLS; hashed in the service layer before hitting the DB
    password: str = Field(min_length=8, max_length=128)


class UserRead(UserBase):
    """Safe projection returned by the API (no hashed_password)."""

    id: UUID
    is_active: bool
    is_verified: bool
    role: UserRole
    created_at: datetime

    # from_attributes=True lets Pydantic read values off an ORM instance
    model_config = ConfigDict(from_attributes=True)
