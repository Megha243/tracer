from __future__ import annotations

import logging
from email.message import EmailMessage

import aiosmtplib

from app.core.config import settings

logger = logging.getLogger(__name__)


class Emailer:
    async def send(self, *, to_email: str, subject: str, text: str) -> None:
        """Send an email via SMTP without blocking the event loop."""
        # In local dev/test we may not have SMTP configured; treat send as best-effort.
        if not settings.SMTP_HOST or not settings.SMTP_FROM_EMAIL:
            return

        msg = EmailMessage()
        msg["From"] = settings.SMTP_FROM_EMAIL
        msg["To"] = to_email
        msg["Subject"] = subject
        msg.set_content(text)

        try:
            await aiosmtplib.send(
                msg,
                hostname=settings.SMTP_HOST,
                port=settings.SMTP_PORT,
                start_tls=settings.SMTP_USE_TLS,
                username=settings.SMTP_USERNAME or None,
                password=settings.SMTP_PASSWORD or None,
            )
        except Exception:
            logger.exception("Failed to send email to %s", to_email)
