"""
FastAPI application entrypoint.

Run locally with:

    uvicorn app.main:app --reload

This module:
- Instantiates the FastAPI app with metadata from ``Settings``.
- Registers CORS middleware when browser origins are configured.
- Mounts the v1 API aggregate router under ``/api/v1``.
- Exposes a tiny ``/health`` probe for uptime checks.
"""

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.v1 import api_router
from app.core.config import settings

#: The ASGI application object. ``uvicorn`` / ``gunicorn`` import this by
#: name (``app.main:app``) to serve HTTP requests.
app = FastAPI(
    title=settings.PROJECT_NAME,
    description="Tracer backend — async FastAPI with JWT auth.",
    version="0.1.0",
)

# --------------------------------------------------------------------------
# Middleware
# --------------------------------------------------------------------------
# CORS is required whenever the frontend runs on a different origin than the
# API (e.g. Vite dev server on :5173 calling the API on :8000).
if settings.BACKEND_CORS_ORIGINS:
    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.BACKEND_CORS_ORIGINS,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

# --------------------------------------------------------------------------
# Routes
# --------------------------------------------------------------------------
# Mount every v1 feature router (auth, future users/projects/...) at once.
app.include_router(api_router, prefix=settings.API_V1_PREFIX)


@app.get("/health", tags=["health"], summary="Liveness probe")
async def health() -> dict[str, str]:
    """Return ``{'status': 'ok'}`` so orchestrators can check the service is up.

    Deliberately does **not** touch the database — a DB outage should not
    mark the pod as down (that's a readiness probe's job).
    """
    return {"status": "ok"}
