"""CSRF protection middleware for state-changing requests.

Cross-origin compatible approach:
  1. On every response we set a ``csrf_token`` cookie (not HttpOnly) AND
     expose the token via the ``X-CSRF-Token`` response header.
  2. On mutating requests we check the ``X-CSRF-Token`` request header
     against the cookie value.
  3. The frontend reads the token from the **response header** (works
     cross-origin, unlike reading the cookie via document.cookie) and
     echoes it on subsequent requests.

This keeps CSRF protection intact while supporting cross-origin deployments.
"""

import secrets

from starlette.middleware.base import BaseHTTPMiddleware, RequestResponseEndpoint
from starlette.requests import Request
from starlette.responses import Response

from app.core.config import settings

_CSRF_COOKIE = "csrf_token"
_CSRF_HEADER = "X-CSRF-Token"
_SAFE_METHODS = frozenset({"GET", "HEAD", "OPTIONS"})

# Paths that must be reachable without a CSRF token (login, register, etc.)
_EXEMPT_PATHS = frozenset({
    f"{settings.API_V1_PREFIX}/auth/login",
    f"{settings.API_V1_PREFIX}/auth/register",
    f"{settings.API_V1_PREFIX}/auth/refresh",
    f"{settings.API_V1_PREFIX}/auth/logout",
    f"{settings.API_V1_PREFIX}/auth/verify-email",
    f"{settings.API_V1_PREFIX}/auth/resend-verification",
    f"{settings.API_V1_PREFIX}/auth/forgot-password",
    f"{settings.API_V1_PREFIX}/auth/reset-password",
    "/health",
})


class CSRFMiddleware(BaseHTTPMiddleware):
    """Double-submit cookie CSRF protection (cross-origin safe)."""

    async def dispatch(self, request: Request, call_next: RequestResponseEndpoint) -> Response:
        # Safe methods and exempt paths skip the check
        if request.method in _SAFE_METHODS or request.url.path in _EXEMPT_PATHS:
            response = await call_next(request)
        else:
            cookie_token = request.cookies.get(_CSRF_COOKIE)
            header_token = request.headers.get(_CSRF_HEADER)

            if not cookie_token or not header_token or cookie_token != header_token:
                return Response(
                    content='{"detail":"CSRF token missing or invalid"}',
                    status_code=403,
                    media_type="application/json",
                )
            response = await call_next(request)

        # Ensure the CSRF cookie is always present
        csrf_value = request.cookies.get(_CSRF_COOKIE) or secrets.token_hex(32)
        if _CSRF_COOKIE not in request.cookies:
            response.set_cookie(
                key=_CSRF_COOKIE,
                value=csrf_value,
                httponly=False,
                secure=settings.COOKIE_SECURE,
                samesite=settings.COOKIE_SAMESITE,
                domain=settings.COOKIE_DOMAIN,
                path="/",
            )

        # Always expose the token in a response header so cross-origin
        # frontends can read it (they can't read the cookie via JS)
        response.headers[_CSRF_HEADER] = csrf_value

        return response
