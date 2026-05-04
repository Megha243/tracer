"""CSRF protection middleware for state-changing requests.

When ``COOKIE_SAMESITE=none`` the browser will attach cookies on cross-site
requests, so an attacker's page could trigger POST/PUT/DELETE calls
automatically.  This middleware mitigates that by requiring a matching
``X-CSRF-Token`` header for every mutating request.

Flow:
  1. On any response, if the client has no ``csrf_token`` cookie we set one
     (a random hex token).  The cookie is **not** HttpOnly so the frontend
     JS can read it.
  2. On every POST / PUT / PATCH / DELETE request the middleware compares
     the ``X-CSRF-Token`` header against the ``csrf_token`` cookie.
  3. If they don't match → 403 Forbidden.

The frontend just needs to read ``document.cookie`` for ``csrf_token`` and
send it back as ``X-CSRF-Token`` on every mutating fetch/axios call.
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
    """Double-submit cookie CSRF protection."""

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

        # Ensure the CSRF cookie is always set so the frontend can read it
        if _CSRF_COOKIE not in request.cookies:
            response.set_cookie(
                key=_CSRF_COOKIE,
                value=secrets.token_hex(32),
                httponly=False,  # JS must be able to read this
                secure=settings.COOKIE_SECURE,
                samesite=settings.COOKIE_SAMESITE,
                domain=settings.COOKIE_DOMAIN,
                path="/",
            )

        return response
