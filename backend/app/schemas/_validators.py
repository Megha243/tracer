"""Shared Pydantic field validators."""


def validate_password_complexity(v: str) -> str:
    """Enforce minimum password complexity rules.

    Requires: 1 uppercase, 1 lowercase, 1 digit, 1 special character.
    """
    errors: list[str] = []
    if not any(c.isupper() for c in v):
        errors.append("at least one uppercase letter")
    if not any(c.islower() for c in v):
        errors.append("at least one lowercase letter")
    if not any(c.isdigit() for c in v):
        errors.append("at least one digit")
    if not any(c in "!@#$%^&*()_+-=[]{}|;:',.<>?/`~" for c in v):
        errors.append("at least one special character")
    if errors:
        raise ValueError("Password must contain: " + ", ".join(errors))
    return v
