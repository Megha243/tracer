"""Application settings loaded from environment variables via pydantic-settings.

Centralises config so no other module reads os.environ directly, and
validates types at startup so a misconfigured deploy fails fast.
"""

from functools import lru_cache
from typing import Annotated

from pydantic import Field, field_validator
from pydantic_settings import BaseSettings, NoDecode, SettingsConfigDict


class Settings(BaseSettings):
    """Typed container for every env-driven value in the app."""

    # App metadata
    PROJECT_NAME: str = "Tracer Backend"
    API_V1_PREFIX: str = "/api/v1"

    # Async SQLAlchemy URL (sqlite+aiosqlite for dev, postgresql+asyncpg for prod)
    DATABASE_URL: str

    # Separate secrets so a leak of one family doesn't compromise the other
    SECRET_KEY: str
    REFRESH_SECRET_KEY: str
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60
    REFRESH_TOKEN_EXPIRE_DAYS: int = 7

    # Cookie settings for access/refresh tokens
    ACCESS_COOKIE_NAME: str = "access_token"
    REFRESH_COOKIE_NAME: str = "refresh_token"
    # Secure=True requires HTTPS; set False for local http dev
    COOKIE_SECURE: bool = False
    # SameSite: 'lax' | 'strict' | 'none'. 'none' REQUIRES Secure=True.
    COOKIE_SAMESITE: str = "lax"
    # Restrict cookie to this path; empty string -> whole site
    COOKIE_DOMAIN: str | None = None

    # NoDecode: accept comma-separated string, we parse in _split_cors below
    BACKEND_CORS_ORIGINS: Annotated[list[str], NoDecode] = Field(default_factory=list)

    # Rate limiting — slowapi backed by Redis in prod, in-memory fallback in dev.
    # If REDIS_URL is unset we fall back to 'memory://' so local dev Just Works.
    REDIS_URL: str | None = None
    # Token bucket-style expressions per slowapi syntax: "<n>/<period>"
    RATE_LIMIT_LOGIN: str = "5/minute"
    RATE_LIMIT_REGISTER: str = "10/hour"
    # Refresh is hit on every access-token expiry; keep generous but bounded
    RATE_LIMIT_REFRESH: str = "20/minute"
    # Kill-switch for the limiter (useful in tests)
    RATE_LIMIT_ENABLED: bool = True

    # Logging — stdlib logging level name (DEBUG, INFO, WARNING, ERROR)
    LOG_LEVEL: str = "INFO"
    # Log format: "text" for human-readable, "json" for structured (prod/cloud)
    LOG_FORMAT: str = "text"

    # Trusted proxy IPs for X-Forwarded-For header processing.
    # Comma-separated list. Use private ranges for production (e.g. "10.0.0.0/8,172.16.0.0/12").
    TRUSTED_PROXY_IPS: Annotated[list[str], NoDecode] = Field(default_factory=lambda: ["127.0.0.1"])

    # ------- Email (SMTP) -------
    SMTP_HOST: str | None = None
    SMTP_PORT: int = 587
    SMTP_USERNAME: str | None = None
    SMTP_PASSWORD: str | None = None
    SMTP_FROM_EMAIL: str | None = None
    SMTP_USE_TLS: bool = True

    # Public base URL used to construct clickable links in emails.
    # Example: https://tracer.example.com
    FRONTEND_PUBLIC_URL: str = "http://localhost:5173"

    @field_validator("BACKEND_CORS_ORIGINS", mode="before")
    @classmethod
    def _split_cors(cls, v):
        """Turn 'a,b,c' into ['a','b','c'] before validation."""
        if isinstance(v, str):
            return [o.strip() for o in v.split(",") if o.strip()]
        return v

    @field_validator("TRUSTED_PROXY_IPS", mode="before")
    @classmethod
    def _split_proxy_ips(cls, v):
        """Turn 'a,b,c' into ['a','b','c'] before validation."""
        if isinstance(v, str):
            return [o.strip() for o in v.split(",") if o.strip()]
        return v

    model_config = SettingsConfigDict(
        env_file=".env",
        case_sensitive=True,
        extra="ignore",
    )


@lru_cache
def get_settings() -> Settings:
    """Return the cached Settings singleton."""
    return Settings()  # type: ignore[call-arg]


settings = get_settings()
