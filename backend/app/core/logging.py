"""Application logging configuration.

Supports two output formats controlled by the LOG_FORMAT env var:
- "text" (default): Human-readable plain-text for local development.
- "json": Structured JSON lines for production (CloudWatch, Datadog, ELK).

Both formats include a request_id field that propagates through the async
call stack via contextvars.  A Starlette middleware assigns a fresh id per
request and echoes it back in the X-Request-ID response header.
"""

from __future__ import annotations

import json
import logging
import sys
import uuid
from collections.abc import Callable
from contextvars import ContextVar
from datetime import UTC, datetime

from starlette.middleware.base import BaseHTTPMiddleware
from starlette.requests import Request
from starlette.responses import Response

from app.core.config import settings

# ContextVar is safe across asyncio tasks — each request gets its own value
_request_id_ctx: ContextVar[str] = ContextVar("request_id", default="-")


def get_request_id() -> str:
    """Return the current request id, or '-' if called outside a request."""
    return _request_id_ctx.get()


class _RequestIdFilter(logging.Filter):
    """Inject the current request id into every LogRecord as 'request_id'."""

    def filter(self, record: logging.LogRecord) -> bool:
        record.request_id = get_request_id()  # type: ignore[attr-defined]
        return True


# ── Formatters ────────────────────────────────────────────────────────────────

_TEXT_FORMAT = "%(asctime)s %(levelname)-7s [%(name)s] [rid=%(request_id)s] %(message)s"


class _JsonFormatter(logging.Formatter):
    """Emit each log record as a single JSON line."""

    def format(self, record: logging.LogRecord) -> str:
        log_entry = {
            "timestamp": datetime.fromtimestamp(
                record.created, tz=UTC
            ).isoformat(),
            "level": record.levelname,
            "logger": record.name,
            "request_id": getattr(record, "request_id", "-"),
            "message": record.getMessage(),
        }
        if record.exc_info and record.exc_info[0] is not None:
            log_entry["exception"] = self.formatException(record.exc_info)
        return json.dumps(log_entry, default=str)


# ── Configuration ─────────────────────────────────────────────────────────────


def configure_logging() -> None:
    """Configure the root logger. Safe to call repeatedly (idempotent)."""
    root = logging.getLogger()
    # Drop any handlers a previous call (or uvicorn) attached so formatting
    # stays consistent across reloads/tests.
    for h in list(root.handlers):
        root.removeHandler(h)

    handler = logging.StreamHandler(stream=sys.stdout)
    handler.addFilter(_RequestIdFilter())

    if settings.LOG_FORMAT.lower() == "json":
        handler.setFormatter(_JsonFormatter())
    else:
        handler.setFormatter(logging.Formatter(_TEXT_FORMAT))

    root.addHandler(handler)
    root.setLevel(settings.LOG_LEVEL.upper())

    # Tame noisy third-party loggers
    logging.getLogger("uvicorn.access").setLevel(logging.WARNING)


class RequestIdMiddleware(BaseHTTPMiddleware):
    """Assign a request id to every request and expose it on the response."""

    async def dispatch(self, request: Request, call_next: Callable) -> Response:
        # Trust an incoming header if the caller already has a trace id,
        # otherwise mint a short uuid4 hex string.
        rid = request.headers.get("X-Request-ID") or uuid.uuid4().hex[:12]
        token = _request_id_ctx.set(rid)
        try:
            response = await call_next(request)
        finally:
            _request_id_ctx.reset(token)
        response.headers["X-Request-ID"] = rid
        return response
