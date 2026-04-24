"""
Pydantic schemas for the ``User`` resource.

These classes are the *contract* between the API and the outside world.
They are intentionally separate from the SQLAlchemy ORM models so that:
- We can evolve DB columns without breaking the API (and vice versa).
- Secrets (``hashed_password``) never leak through auto-serialisation.
- Input validation is declarative and runs before any business logic.

Schema hierarchy
----------------
``UserBase``       — fields common to create & read (email, username).
``UserCreate``     — ``UserBase`` + plaintext password (request body).
``UserRead``       — ``UserBase`` + server-only fields (id, timestamps).
"""

from datetime import datetime
from uuid import UUID

from pydantic import BaseModel, ConfigDict, EmailStr, Field


class UserBase(BaseModel):
    """Fields shared by user creation requests and user read responses."""

    #: RFC-compliant email. Pydantic's ``EmailStr`` uses the email-validator
    #: package under the hood to catch typos like "foo@bar" early.
    email: EmailStr

    #: Display handle. Length + pattern enforced here so malformed input
    #: is rejected before it ever reaches the service layer.
    username: str = Field(
        min_length=3,
        max_length=50,
        pattern=r"^[a-zA-Z0-9_]+$",
        description="3-50 chars, alphanumeric and underscores only.",
    )


class UserCreate(UserBase):
    """Payload accepted by ``POST /auth/register``.

    The password travels in plaintext over TLS, is validated for a
    reasonable minimum length, then hashed with bcrypt inside the service
    layer before it ever hits the database.
    """

    password: str = Field(
        min_length=8,
        max_length=128,
        description="Plaintext password; hashed server-side with bcrypt.",
    )


class UserRead(UserBase):
    """Safe projection of a user returned by the API.

    Deliberately omits ``hashed_password`` and any other sensitive columns.
    ``from_attributes=True`` lets Pydantic read values directly off a
    SQLAlchemy ORM instance, so routes can ``return user_model`` directly.
    """

    id: UUID
    is_active: bool
    is_verified: bool
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)
