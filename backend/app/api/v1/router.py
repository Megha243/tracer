"""v1 API aggregator.

Collects every v1 feature router under a single APIRouter so main.py can
mount them all at once.
"""

from fastapi import APIRouter

from app.api.v1 import auth, comments, invitations, issues, projects, users

api_router = APIRouter()

# Register feature routers here
api_router.include_router(auth.router)
api_router.include_router(issues.router)
api_router.include_router(comments.router)
api_router.include_router(users.router)
api_router.include_router(projects.router)
api_router.include_router(invitations.router)
