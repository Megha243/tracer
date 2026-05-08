"""Pydantic schemas for auth tokens."""

from pydantic import BaseModel, Field


class TokenPair(BaseModel):
    """Response body for /auth/login and /auth/refresh."""

    access_token: str
    refresh_token: str
    # Always 'bearer' — lets clients build the Authorization header generically
    token_type: str = Field(default="bearer")


class RefreshRequest(BaseModel):
    """Request body for /auth/refresh and /auth/logout.

    Sent in body (not header) so it's not captured by access/proxy logs.
    """

    refresh_token: str
