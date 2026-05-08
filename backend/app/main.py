"""FastAPI entrypoint.

Run locally: ``uvicorn app.main:app --reload``
"""

import logging
import traceback

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from slowapi import _rate_limit_exceeded_handler
from slowapi.errors import RateLimitExceeded
from slowapi.middleware import SlowAPIMiddleware
from starlette.middleware.gzip import GZipMiddleware
from uvicorn.middleware.proxy_headers import ProxyHeadersMiddleware

from app.api.v1 import api_router
from app.core.config import settings
from app.core.csrf import CSRFMiddleware
from app.core.logging import RequestIdMiddleware, configure_logging
from app.core.rate_limit import limiter

# Configure root logger before anything else so imports below log correctly
configure_logging()

logger = logging.getLogger(__name__)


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

# GZip middleware — compress responses over 500 bytes for faster transfers
app.add_middleware(GZipMiddleware, minimum_size=500)

# Request-id middleware runs for every request so even 429s/errors get an id
app.add_middleware(RequestIdMiddleware)

# CSRF protection — double-submit cookie pattern for state-changing requests
app.add_middleware(CSRFMiddleware)

# CORS required when the browser frontend runs on a different origin
if settings.BACKEND_CORS_ORIGINS:
    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.BACKEND_CORS_ORIGINS,
        allow_credentials=True,
        allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
        allow_headers=[
            "Authorization",
            "Content-Type",
            "Accept",
            "Origin",
            "X-Request-ID",
            "X-CSRF-Token",
        ],
        expose_headers=["X-CSRF-Token"],
    )

# ProxyHeadersMiddleware — trusts X-Forwarded-For / X-Forwarded-Proto from
# the reverse proxy so request.client.host reflects the real client IP.
# Must be outermost (added last) so rate limiting and logging see the real IP.
app.add_middleware(ProxyHeadersMiddleware, trusted_hosts=settings.TRUSTED_PROXY_IPS)

# ---------------------------------------------------------------------------
# Global exception handlers
# ---------------------------------------------------------------------------

@app.exception_handler(RequestValidationError)
async def request_validation_error_handler(
    request: Request, exc: RequestValidationError
) -> JSONResponse:
    """Return a structured 422 response for malformed / invalid requests."""
    logger.warning("Validation error on %s %s: %s", request.method, request.url.path, exc.errors())
    return JSONResponse(
        status_code=422,
        content={
            "detail": "Request validation failed",
            "errors": [
                {
                    "loc": list(err.get("loc", [])),
                    "msg": err.get("msg", ""),
                    "type": err.get("type", ""),
                }
                for err in exc.errors()
            ],
        },
    )


@app.exception_handler(Exception)
async def unhandled_exception_handler(
    request: Request, exc: Exception
) -> JSONResponse:
    """Catch-all for unexpected server errors — log the traceback and return a
    generic 500 so internal details never leak to the client."""
    logger.error(
        "Unhandled exception on %s %s: %s\n%s",
        request.method,
        request.url.path,
        exc,
        traceback.format_exc(),
    )
    return JSONResponse(
        status_code=500,
        content={"detail": "An unexpected error occurred. Please try again later."},
    )


# Mount all v1 routers under /api/v1
app.include_router(api_router, prefix=settings.API_V1_PREFIX)


@app.get("/health", tags=["health"], summary="Liveness probe")
async def health() -> dict[str, str]:
    """Cheap liveness probe — does NOT touch the database."""
    return {"status": "ok"}
