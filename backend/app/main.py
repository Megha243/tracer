"""FastAPI entrypoint.

Run locally: ``uvicorn app.main:app --reload``
"""

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from slowapi import _rate_limit_exceeded_handler
from slowapi.errors import RateLimitExceeded
from slowapi.middleware import SlowAPIMiddleware

from app.api.v1 import api_router
from app.core.config import settings
from app.core.logging import RequestIdMiddleware, configure_logging
from app.core.rate_limit import limiter

# Configure root logger before anything else so imports below log correctly
configure_logging()


app = FastAPI(
    title=settings.PROJECT_NAME,
    description="Tracer backend — async FastAPI with JWT auth.",
    version="0.1.0",
)

# Rate limiter — attach to app state so @limiter.limit decorators work,
# register the 429 handler, and install the middleware that runs them.
app.state.limiter = limiter
app.add_exception_handler(RateLimitExceeded, _rate_limit_exceeded_handler)
app.add_middleware(SlowAPIMiddleware)

# Request-id middleware runs for every request so even 429s/errors get an id
app.add_middleware(RequestIdMiddleware)

# CORS required when the browser frontend runs on a different origin
if settings.BACKEND_CORS_ORIGINS:
    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.BACKEND_CORS_ORIGINS,
        # Allow any Netlify deploy-preview or branch-deploy subdomain
        allow_origin_regex=r"https://.*--tracer-frontendd\.netlify\.app",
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
