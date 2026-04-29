"""Unit tests for app.core.security (hashing + JWT helpers)."""

from datetime import UTC, datetime, timedelta

import pytest
from jose import JWTError, jwt

from app.core.config import settings
from app.core.security import (
    create_access_token,
    create_refresh_token,
    decode_token,
    hash_password,
    verify_password,
)

# ---------- Password hashing ----------


class TestPasswordHashing:
    def test_hash_is_not_plaintext(self):
        h = hash_password("supersecret")
        assert h != "supersecret"
        # bcrypt output always starts with $2 family prefix
        assert h.startswith("$2")

    def test_hash_is_salted_unique(self):
        # Same plaintext -> different hashes (random salt)
        h1 = hash_password("supersecret")
        h2 = hash_password("supersecret")
        assert h1 != h2

    def test_verify_correct_password(self):
        h = hash_password("supersecret")
        assert verify_password("supersecret", h) is True

    def test_verify_wrong_password(self):
        h = hash_password("supersecret")
        assert verify_password("wrong", h) is False

    def test_verify_malformed_hash_returns_false(self):
        # Should not raise
        assert verify_password("anything", "not-a-real-hash") is False

    def test_long_password_is_clamped(self):
        # bcrypt is 72-byte limited; we clamp, so this should not raise
        long = "a" * 200
        h = hash_password(long)
        assert verify_password(long, h) is True
        # Distinct-within-72-bytes value also verifies against a hash of the
        # same first 72 bytes (documents clamp behaviour)
        assert verify_password("a" * 72, h) is True


# ---------- JWT creation + decoding ----------


class TestAccessToken:
    def test_create_and_decode_roundtrip(self):
        token, jti, exp = create_access_token("user-123")
        payload = decode_token(token, token_type="access")
        assert payload["sub"] == "user-123"
        assert payload["type"] == "access"
        assert payload["jti"] == jti
        assert exp > datetime.now(UTC)

    def test_access_token_rejected_as_refresh(self):
        token, _, _ = create_access_token("user-123")
        with pytest.raises(JWTError):
            decode_token(token, token_type="refresh")

    def test_tampered_token_rejected(self):
        token, _, _ = create_access_token("user-123")
        # Corrupt the signature portion to guarantee decode failure
        parts = token.rsplit(".", 1)
        sig = parts[1]
        corrupted_sig = "".join(
            ("A" if c != "A" else "B") for c in sig
        )
        tampered = parts[0] + "." + corrupted_sig
        with pytest.raises(JWTError):
            decode_token(tampered, token_type="access")

    def test_expired_token_rejected(self):
        # Build a token whose exp is already in the past
        past = int((datetime.now(UTC) - timedelta(minutes=1)).timestamp())
        expired = jwt.encode(
            {"sub": "u", "type": "access", "exp": past, "iat": past - 60, "jti": "x"},
            settings.SECRET_KEY,
            algorithm=settings.ALGORITHM,
        )
        with pytest.raises(JWTError):
            decode_token(expired, token_type="access")

    def test_wrong_secret_rejected(self):
        # Sign with refresh secret, then try to decode as access
        bad = jwt.encode(
            {
                "sub": "u",
                "type": "access",
                "exp": int((datetime.now(UTC) + timedelta(minutes=5)).timestamp()),
            },
            settings.REFRESH_SECRET_KEY,
            algorithm=settings.ALGORITHM,
        )
        with pytest.raises(JWTError):
            decode_token(bad, token_type="access")


class TestRefreshToken:
    def test_create_and_decode_roundtrip(self):
        token, jti, exp = create_refresh_token("user-xyz")
        payload = decode_token(token, token_type="refresh")
        assert payload["sub"] == "user-xyz"
        assert payload["type"] == "refresh"
        assert payload["jti"] == jti
        assert exp > datetime.now(UTC)

    def test_refresh_token_rejected_as_access(self):
        token, _, _ = create_refresh_token("user-xyz")
        with pytest.raises(JWTError):
            decode_token(token, token_type="access")
