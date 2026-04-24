"""FastAPI entrypoint.

Run locally: ``uvicorn app.main:app --reload``
"""

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.v1 import api_router
from app.core.config import settings


app = FastAPI(
    title=settings.PROJECT_NAME,
    description="Tracer backend — async FastAPI with JWT auth.",
    version="0.1.0",
)

# CORS required when the browser frontend runs on a different origin
if settings.BACKEND_CORS_ORIGINS:
    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.BACKEND_CORS_ORIGINS,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

# Mount all v1 routers under /api/v1
app.include_router(api_router, prefix=settings.API_V1_PREFIX)


@app.get("/health", tags=["health"], summary="Liveness probe")
async def health() -> dict[str, str]:
    """Cheap liveness probe — does NOT touch the database."""
    return {"status": "ok"}
