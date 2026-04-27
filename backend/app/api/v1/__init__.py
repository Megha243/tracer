"""v1 API package. Exposes the aggregate router for mounting in main.py."""

from app.api.v1.router import api_router

__all__ = ["api_router"]
