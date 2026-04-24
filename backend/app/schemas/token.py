"""
Pydantic schemas for authentication tokens.

These types are the shape of the JSON the client sees when logging in,
refreshing, or logging out. Keeping them in their own module makes it
easy to reuse from multiple routes without leaking domain concepts.
"""

from pydantic import BaseModel, Field


class TokenPair(BaseModel):
    """Response body returned by login and refresh endpoints.

    ``token_type`` is always ``"bearer"`` and is included so that clients
    can construct the ``Authorization: Bearer <access_token>`` header
    without hard-coding the scheme.
    """

    access_token: str = Field(description="Short-lived JWT used on every API call.")
    refresh_token: str = Field(
        description="Long-lived JWT used to obtain new access tokens."
    )
    token_type: str = Field(default="bearer", description="Always 'bearer'.")


class RefreshRequest(BaseModel):
    """Request body for ``POST /auth/refresh`` and ``POST /auth/logout``.

    We accept the refresh token in the body (not a header) because:
    - It avoids logging it in access/proxy logs that often capture
      the ``Authorization`` header.
    - It makes the endpoint explicit and discoverable in OpenAPI.
    """

    refresh_token: str = Field(
        description="The refresh JWT previously issued by /auth/login."
    )
