"""Tests for email sending service (app.services.emailer).

Strategy: Mock aiosmtplib.send to validate correct params are passed
without hitting a real SMTP server.
"""
from __future__ import annotations

from unittest.mock import AsyncMock, patch

import pytest

from app.services.emailer import Emailer


class TestEmailer:
    @pytest.mark.asyncio
    async def test_send_calls_aiosmtplib_with_correct_params(self) -> None:
        with patch("app.services.emailer.settings") as mock_settings:
            mock_settings.SMTP_HOST = "smtp.example.com"
            mock_settings.SMTP_PORT = 587
            mock_settings.SMTP_USE_TLS = True
            mock_settings.SMTP_USERNAME = "user@example.com"
            mock_settings.SMTP_PASSWORD = "secret"
            mock_settings.SMTP_FROM_EMAIL = "noreply@example.com"

            with patch("app.services.emailer.aiosmtplib.send", new_callable=AsyncMock) as mock_send:
                emailer = Emailer()
                await emailer.send(
                    to_email="alice@test.com",
                    subject="Verify your email",
                    text="Click here to verify",
                )

                mock_send.assert_awaited_once()
                call_kwargs = mock_send.call_args.kwargs
                assert call_kwargs["hostname"] == "smtp.example.com"
                assert call_kwargs["port"] == 587
                assert call_kwargs["start_tls"] is True
                assert call_kwargs["username"] == "user@example.com"
                assert call_kwargs["password"] == "secret"

                # Verify the message object
                msg = mock_send.call_args.args[0]
                assert msg["To"] == "alice@test.com"
                assert msg["From"] == "noreply@example.com"
                assert msg["Subject"] == "Verify your email"

    @pytest.mark.asyncio
    async def test_send_noop_when_smtp_host_not_configured(self) -> None:
        with patch("app.services.emailer.settings") as mock_settings:
            mock_settings.SMTP_HOST = ""
            mock_settings.SMTP_FROM_EMAIL = ""

            with patch("app.services.emailer.aiosmtplib.send", new_callable=AsyncMock) as mock_send:
                emailer = Emailer()
                await emailer.send(
                    to_email="alice@test.com",
                    subject="Test",
                    text="Body",
                )
                mock_send.assert_not_awaited()

    @pytest.mark.asyncio
    async def test_send_noop_when_from_email_not_configured(self) -> None:
        with patch("app.services.emailer.settings") as mock_settings:
            mock_settings.SMTP_HOST = "smtp.example.com"
            mock_settings.SMTP_FROM_EMAIL = ""

            with patch("app.services.emailer.aiosmtplib.send", new_callable=AsyncMock) as mock_send:
                emailer = Emailer()
                await emailer.send(
                    to_email="alice@test.com",
                    subject="Test",
                    text="Body",
                )
                mock_send.assert_not_awaited()

    @pytest.mark.asyncio
    async def test_send_swallows_smtp_exception(self) -> None:
        with patch("app.services.emailer.settings") as mock_settings:
            mock_settings.SMTP_HOST = "smtp.example.com"
            mock_settings.SMTP_PORT = 587
            mock_settings.SMTP_USE_TLS = False
            mock_settings.SMTP_USERNAME = ""
            mock_settings.SMTP_PASSWORD = ""
            mock_settings.SMTP_FROM_EMAIL = "noreply@example.com"

            with patch(
                "app.services.emailer.aiosmtplib.send",
                new_callable=AsyncMock,
                side_effect=Exception("SMTP connection refused"),
            ):
                emailer = Emailer()
                # Should not raise
                await emailer.send(
                    to_email="alice@test.com",
                    subject="Test",
                    text="Body",
                )

    @pytest.mark.asyncio
    async def test_send_password_reset_email(self) -> None:
        with patch("app.services.emailer.settings") as mock_settings:
            mock_settings.SMTP_HOST = "smtp.example.com"
            mock_settings.SMTP_PORT = 587
            mock_settings.SMTP_USE_TLS = True
            mock_settings.SMTP_USERNAME = "user@example.com"
            mock_settings.SMTP_PASSWORD = "secret"
            mock_settings.SMTP_FROM_EMAIL = "noreply@example.com"

            with patch("app.services.emailer.aiosmtplib.send", new_callable=AsyncMock) as mock_send:
                emailer = Emailer()
                await emailer.send(
                    to_email="bob@test.com",
                    subject="Reset your password",
                    text="Use this link: https://app.example.com/reset?token=xyz",
                )

                msg = mock_send.call_args.args[0]
                assert msg["Subject"] == "Reset your password"
                assert msg["To"] == "bob@test.com"
