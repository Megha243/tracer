"""
Application settings loaded from environment variables using pydantic-settings.
Why:
- Centralizes configuration in one place so other modules never read os.environ.
- Validates types at startup (fails fast if something is missing/wrong).
"""
from functools import lru_cache
from typing import List
from pydantic import Field, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

class Settings(BaseSettings):

    # --- App metadata ---
    PROJECT_NAME: str = "Traker Backend"
    API_V1_PREFIX: str = "/api/v1"

    # --- Database ---
    # Async SQLAlchemy URL. sqlite+aiosqlite for local dev, postgresql+asyncpg for prod.
    DATABASE_URL: str
    
    # --- JWT / security ---
    SECRET_KEY: str                         # signs access tokens
    REFRESH_SECRET_KEY: str                 # signs refresh tokens (separate key = compromise isolation)
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60
    REFRESH_TOKEN_EXPIRE_DAYS: int = 7

    # --- CORS ---
    BACKEND_CORS_ORIGINS: List[str] = Field(default_factory=list)

    # Allow comma-separated string in .env, auto-split into list
    @field_validator("BACKEND_CORS_ORIGINS", mode="before")
    @classmethod
    def _split_cors(cls, v):
        if isinstance(v, str):
            return [o.strip() for o in v.split(",") if o.strip()]
        return v
    
    # Tell pydantic where to load env vars from
    model_config = SettingsConfigDict(env_file=".env", case_sensitive=True, extra="ignore")
    
@lru_cache                           # cache so Settings() returns the same instance everywhere
def get_settings() -> Settings:
    return Settings()
settings = get_settings()            # module-level singleton for easy import