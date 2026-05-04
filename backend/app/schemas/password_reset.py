from pydantic import BaseModel, EmailStr, Field, field_validator

from app.schemas._validators import validate_password_complexity


class ForgotPasswordRequest(BaseModel):
    email: EmailStr


class ResetPasswordRequest(BaseModel):
    token: str = Field(min_length=20)
    new_password: str = Field(min_length=8, max_length=128)

    @field_validator("new_password")
    @classmethod
    def password_complexity(cls, v: str) -> str:
        return validate_password_complexity(v)


class VerifyEmailRequest(BaseModel):
    token: str = Field(min_length=20)
