"""
v1 API aggregator.

This module collects every v1 feature router (auth, and in the future:
users, projects, ...) under a single ``APIRouter``. ``app/main.py`` then
mounts this aggregate under the configured ``API_V1_PREFIX``.

Adding a new feature module? Import its ``router`` and call
``api_router.include_router(...)`` below.
"""

from fastapi import APIRouter

from app.api.v1 import auth

#: Aggregate v1 router. Mounted at ``/api/v1`` by ``main.py``.
api_router = APIRouter()

# Register feature routers here.
api_router.include_router(auth.router)
