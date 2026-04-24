"""
Application settings loaded from environment variables using pydantic-settings.

Why this module exists
----------------------
- Centralises configuration so no other module ever touches ``os.environ``.
- Validates types at import time — misconfiguration fails fast, not mid-request.
- Exposes a cached singleton (``settings``) for convenient imports everywhere.
"""

from functools import lru_cache
from typing import Annotated, List

from pydantic import Field, field_validator
from pydantic_settings import BaseSettings, NoDecode, SettingsConfigDict


class Settings(BaseSettings):
    """Typed container for every environment-driven value in the app."""

    # ------------------ App metadata ------------------
    PROJECT_NAME: str = "Tracer Backend"
    API_V1_PREFIX: str = "/api/v1"

    # ------------------ Database ------------------
    #: Async SQLAlchemy URL.
    #: - Local dev:  ``sqlite+aiosqlite:///./tracer.db``
    #: - Production: ``postgresql+asyncpg://user:pass@host:5432/db``
    DATABASE_URL: str

    # ------------------ JWT / Security ------------------
    #: HMAC secret used to sign short-lived access tokens.
    SECRET_KEY: str
    #: Separate secret for refresh tokens so a leak of one does not compromise
    #: the other family of tokens.
    REFRESH_SECRET_KEY: str
    #: JWT signing algorithm. HS256 is symmetric and perfectly fine here.
    ALGORITHM: str = "HS256"
    #: Access token lifetime (minutes). Keep short — it cannot be revoked.
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60
    #: Refresh token lifetime (days). Backed by a DB row so it *can* be revoked.
    REFRESH_TOKEN_EXPIRE_DAYS: int = 7

    # ------------------ CORS ------------------
    #: Browser origins permitted to call the API. Accepts a comma-separated
    #: string in the env file and is split by the validator below.
    #:
    #: ``Annotated[..., NoDecode]`` tells pydantic-settings NOT to try JSON-
    #: decoding the raw env value — our ``_split_cors`` validator handles it.
    BACKEND_CORS_ORIGINS: Annotated[List[str], NoDecode] = Field(default_factory=list)

    @field_validator("BACKEND_CORS_ORIGINS", mode="before")
    @classmethod
    def _split_cors(cls, v):
        """Accept a comma-separated string and turn it into a list of origins."""
        if isinstance(v, str):
            return [o.strip() for o in v.split(",") if o.strip()]
        return v

    #: Tell pydantic-settings where to load variables from. ``extra="ignore"``
    #: means we won't fail if the env contains unrelated keys.
    model_config = SettingsConfigDict(
        env_file=".env",
        case_sensitive=True,
        extra="ignore",
    )


@lru_cache
def get_settings() -> Settings:
    """Return the cached settings instance.

    ``lru_cache`` guarantees that ``Settings`` is instantiated exactly once
    per process, which is important both for performance (reading ``.env``)
    and for correctness (every module sees the same config).
    """
    return Settings()  # type: ignore[call-arg]  # fields come from env


#: Module-level singleton; import as ``from app.core.config import settings``.
settings = get_settings()
