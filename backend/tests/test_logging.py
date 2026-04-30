"""Tests for JSON structured logging (app.core.logging).

Validates that LOG_FORMAT=json produces valid JSON lines with expected fields.
"""
from __future__ import annotations

import json
import logging
from unittest.mock import patch

import pytest

from app.core.logging import _JsonFormatter, _RequestIdFilter, configure_logging


class TestJsonFormatter:
    def test_emits_valid_json(self) -> None:
        formatter = _JsonFormatter()
        record = logging.LogRecord(
            name="test.logger",
            level=logging.INFO,
            pathname="test.py",
            lineno=1,
            msg="Hello %s",
            args=("world",),
            exc_info=None,
        )
        record.request_id = "abc123"  # type: ignore[attr-defined]
        output = formatter.format(record)

        parsed = json.loads(output)
        assert parsed["level"] == "INFO"
        assert parsed["logger"] == "test.logger"
        assert parsed["message"] == "Hello world"
        assert parsed["request_id"] == "abc123"
        assert "timestamp" in parsed

    def test_includes_exception_when_present(self) -> None:
        formatter = _JsonFormatter()
        try:
            raise ValueError("test error")
        except ValueError:
            import sys

            exc_info = sys.exc_info()

        record = logging.LogRecord(
            name="test.logger",
            level=logging.ERROR,
            pathname="test.py",
            lineno=1,
            msg="Something failed",
            args=(),
            exc_info=exc_info,
        )
        record.request_id = "-"  # type: ignore[attr-defined]
        output = formatter.format(record)

        parsed = json.loads(output)
        assert "exception" in parsed
        assert "ValueError" in parsed["exception"]
        assert "test error" in parsed["exception"]

    def test_no_exception_key_when_no_exc_info(self) -> None:
        formatter = _JsonFormatter()
        record = logging.LogRecord(
            name="app", level=logging.DEBUG, pathname="", lineno=0,
            msg="debug msg", args=(), exc_info=None,
        )
        record.request_id = "-"  # type: ignore[attr-defined]
        output = formatter.format(record)
        parsed = json.loads(output)
        assert "exception" not in parsed


class TestRequestIdFilter:
    def test_injects_request_id_into_record(self) -> None:
        filt = _RequestIdFilter()
        record = logging.LogRecord(
            name="test", level=logging.INFO, pathname="", lineno=0,
            msg="test", args=(), exc_info=None,
        )
        assert filt.filter(record) is True
        assert hasattr(record, "request_id")

    def test_default_request_id_is_dash(self) -> None:
        filt = _RequestIdFilter()
        record = logging.LogRecord(
            name="test", level=logging.INFO, pathname="", lineno=0,
            msg="test", args=(), exc_info=None,
        )
        filt.filter(record)
        assert record.request_id == "-"  # type: ignore[attr-defined]


class TestConfigureLogging:
    def test_json_format_sets_json_formatter(self) -> None:
        with patch("app.core.logging.settings") as mock_settings:
            mock_settings.LOG_FORMAT = "json"
            mock_settings.LOG_LEVEL = "INFO"
            configure_logging()

        root = logging.getLogger()
        assert len(root.handlers) >= 1
        handler = root.handlers[-1]
        assert isinstance(handler.formatter, _JsonFormatter)

    def test_text_format_does_not_use_json_formatter(self) -> None:
        with patch("app.core.logging.settings") as mock_settings:
            mock_settings.LOG_FORMAT = "text"
            mock_settings.LOG_LEVEL = "INFO"
            configure_logging()

        root = logging.getLogger()
        handler = root.handlers[-1]
        assert not isinstance(handler.formatter, _JsonFormatter)
