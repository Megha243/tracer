from fastapi import FastAPI

from app.core.config import settings
from app.core.database import engine
from app.models.base import Base

# Import all models here so Base.metadata is populated
# from app.models import user, issue, comment  ← uncomment as you add models


def create_tables() -> None:
    """Create all tables on startup. Replace with Alembic when ready."""
    Base.metadata.create_all(bind=engine)


def create_app() -> FastAPI:
    app = FastAPI(
        title="Issue Tracker API",
        version="0.1.0",
        debug=settings.DEBUG,
    )

    @app.on_event("startup")
    async def on_startup() -> None:
        create_tables()

    @app.get("/health", tags=["health"])
    def health_check() -> dict:
        return {"status": "ok", "env": settings.APP_ENV}

    # Register routers here as you build them
    # from app.api.v1 import auth, issues
    # app.include_router(auth.router, prefix="/api/auth", tags=["auth"])

    return app


app = create_app()