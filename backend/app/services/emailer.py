from __future__ import annotations

import smtplib
from email.message import EmailMessage

from app.core.config import settings


class Emailer:
    def send(self, *, to_email: str, subject: str, text: str) -> None:
        # In local dev/test we may not have SMTP configured; treat send as best-effort.
        if not settings.SMTP_HOST or not settings.SMTP_FROM_EMAIL:
            return

        msg = EmailMessage()
        msg["From"] = settings.SMTP_FROM_EMAIL
        msg["To"] = to_email
        msg["Subject"] = subject
        msg.set_content(text)

        server = smtplib.SMTP(settings.SMTP_HOST, settings.SMTP_PORT)
        try:
            if settings.SMTP_USE_TLS:
                server.starttls()
            if settings.SMTP_USERNAME and settings.SMTP_PASSWORD:
                server.login(settings.SMTP_USERNAME, settings.SMTP_PASSWORD)
            server.send_message(msg)
        finally:
            server.quit()
