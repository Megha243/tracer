"""Service package — business-logic layer that sits between routes and repositories."""

from app.services.auth import AuthService

__all__ = ["AuthService"]
