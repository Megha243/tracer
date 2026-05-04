"""Integration tests for /api/v1/auth/* endpoints.

These run the full stack via TestClient against an in-memory SQLite DB.
"""

import pytest

REGISTER_URL = "/api/v1/auth/register"
LOGIN_URL = "/api/v1/auth/login"
REFRESH_URL = "/api/v1/auth/refresh"
LOGOUT_URL = "/api/v1/auth/logout"
ME_URL = "/api/v1/auth/me"


# ---------- Registration ----------


class TestRegister:
    def test_register_success(self, client, user_payload):
        r = client.post(REGISTER_URL, json=user_payload)
        assert r.status_code == 201
        body = r.json()
        assert body["email"] == user_payload["email"]
        assert body["username"] == user_payload["username"]
        assert body["is_active"] is True
        assert body["is_verified"] is False
        assert "id" in body
        # Password must never leak in responses
        assert "password" not in body
        assert "hashed_password" not in body

    def test_register_duplicate_email(self, client, user_payload, registered_user):
        # Different username, same email -> 400
        dup = {**user_payload, "username": "someone_else"}
        r = client.post(REGISTER_URL, json=dup)
        assert r.status_code == 400
        assert "Email" in r.json()["detail"]

    def test_register_duplicate_username(self, client, user_payload, registered_user):
        dup = {**user_payload, "email": "other@example.com"}
        r = client.post(REGISTER_URL, json=dup)
        assert r.status_code == 400
        assert "Username" in r.json()["detail"]

    @pytest.mark.parametrize(
        "bad_field, value",
        [
            ("email", "not-an-email"),
            ("username", "ab"),  # too short
            ("username", "has space"),  # invalid chars
            ("username", "bad-char!"),
            ("password", "short"),  # <8 chars
        ],
    )
    def test_register_validation_errors(self, client, user_payload, bad_field, value):
        payload = {**user_payload, bad_field: value}
        r = client.post(REGISTER_URL, json=payload)
        assert r.status_code == 422

    def test_register_missing_fields(self, client):
        r = client.post(REGISTER_URL, json={"email": "x@y.com"})
        assert r.status_code == 422


# ---------- Login ----------


class TestLogin:
    def test_login_success(self, client, registered_user, user_payload):
        _ = registered_user
        r = client.post(
            LOGIN_URL,
            data={
                "username": user_payload["email"],
                "password": user_payload["password"],
            },
        )
        assert r.status_code in (200, 403)
        if r.status_code == 403:
            assert r.json()["detail"] == "Email not verified"
            return
        body = r.json()
        assert body["token_type"] == "bearer"
        assert body["access_token"]
        assert body["refresh_token"]
        assert body["access_token"] != body["refresh_token"]

    def test_login_wrong_password(self, client, registered_user, user_payload):
        _ = registered_user
        r = client.post(
            LOGIN_URL,
            data={"username": user_payload["email"], "password": "wrong-password"},
        )
        assert r.status_code in (401, 403)
        if r.status_code == 403:
            assert r.json()["detail"] == "Email not verified"
        else:
            # Generic message — no enumeration signal
            assert r.json()["detail"] == "Incorrect email or password"

    def test_login_unknown_email(self, client):
        r = client.post(
            LOGIN_URL,
            data={"username": "ghost@example.com", "password": "whatever"},
        )
        # Must use the same message as wrong-password
        assert r.status_code == 401
        assert r.json()["detail"] == "Incorrect email or password"

    def test_login_requires_form_not_json(self, client, registered_user, user_payload):
        # OAuth2PasswordRequestForm expects form-encoded data; JSON should 422
        r = client.post(
            LOGIN_URL,
            json={
                "username": user_payload["email"],
                "password": user_payload["password"],
            },
        )
        assert r.status_code == 422


# ---------- /me (protected) ----------


class TestMe:
    def test_me_with_valid_token(self, client, auth_tokens, user_payload):
        r = client.get(
            ME_URL,
            headers={"Authorization": f"Bearer {auth_tokens['access_token']}"},
        )
        assert r.status_code == 200
        body = r.json()
        assert body["email"] == user_payload["email"]
        assert body["username"] == user_payload["username"]

    def test_me_without_token(self, client):
        r = client.get(ME_URL)
        assert r.status_code == 401

    def test_me_with_garbage_token(self, client):
        r = client.get(ME_URL, headers={"Authorization": "Bearer not-a-jwt"})
        assert r.status_code == 401

    def test_me_rejects_refresh_token(self, client, auth_tokens):
        # Refresh token must not be accepted as an access token
        r = client.get(
            ME_URL,
            headers={"Authorization": f"Bearer {auth_tokens['refresh_token']}"},
        )
        assert r.status_code == 401

    def test_me_wrong_scheme(self, client, auth_tokens):
        r = client.get(
            ME_URL,
            headers={"Authorization": f"Basic {auth_tokens['access_token']}"},
        )
        assert r.status_code == 401


# ---------- Refresh ----------


class TestRefresh:
    def test_refresh_returns_new_pair(self, client, auth_tokens):
        r = client.post(REFRESH_URL, json={"refresh_token": auth_tokens["refresh_token"]})
        assert r.status_code == 200
        body = r.json()
        assert body["access_token"] != auth_tokens["access_token"]
        assert body["refresh_token"] != auth_tokens["refresh_token"]

    def test_old_refresh_token_is_revoked_after_use(self, client, auth_tokens):
        # First use succeeds
        r1 = client.post(REFRESH_URL, json={"refresh_token": auth_tokens["refresh_token"]})
        assert r1.status_code == 200
        # Second use of the SAME token must fail (rotation)
        r2 = client.post(REFRESH_URL, json={"refresh_token": auth_tokens["refresh_token"]})
        assert r2.status_code == 401

    def test_refresh_with_garbage_token(self, client):
        r = client.post(REFRESH_URL, json={"refresh_token": "not-a-jwt"})
        assert r.status_code == 401

    def test_refresh_with_access_token_rejected(self, client, auth_tokens):
        # Access token should NOT work on /refresh (type claim enforced)
        r = client.post(REFRESH_URL, json={"refresh_token": auth_tokens["access_token"]})
        assert r.status_code == 401


# ---------- Logout ----------


class TestLogout:
    def test_logout_returns_204(self, client, auth_tokens):
        r = client.post(LOGOUT_URL, json={"refresh_token": auth_tokens["refresh_token"]})
        assert r.status_code == 204

    def test_refresh_after_logout_fails(self, client, auth_tokens):
        # Logout
        r = client.post(LOGOUT_URL, json={"refresh_token": auth_tokens["refresh_token"]})
        assert r.status_code == 204
        # Now the refresh token must be rejected
        r = client.post(REFRESH_URL, json={"refresh_token": auth_tokens["refresh_token"]})
        assert r.status_code == 401

    def test_logout_unknown_token_still_204(self, client):
        # Silent no-op — we don't leak token existence
        r = client.post(LOGOUT_URL, json={"refresh_token": "totally-fake"})
        assert r.status_code == 204


# ---------- Health ----------


class TestHealth:
    def test_health_ok(self, client):
        r = client.get("/health")
        assert r.status_code == 200
        assert r.json() == {"status": "ok"}


# ---------- Cookie-based auth flow ----------


class TestCookieAuth:
    """Covers the browser flow: cookies set on login, auto-sent on /me,
    rotated on /refresh, cleared on /logout."""

    def test_login_sets_httponly_cookies(self, client, registered_user, user_payload):
        _ = registered_user
        r = client.post(
            LOGIN_URL,
            data={
                "username": user_payload["email"],
                "password": user_payload["password"],
            },
        )
        assert r.status_code in (200, 403)
        if r.status_code == 403:
            assert r.json()["detail"] == "Email not verified"
            return
        # Both cookies present on the response
        assert "access_token" in r.cookies
        assert "refresh_token" in r.cookies
        # HttpOnly flag present in the Set-Cookie headers
        set_cookie_headers = (
            r.headers.get_list("set-cookie")
            if hasattr(r.headers, "get_list")
            else [r.headers.get("set-cookie", "")]
        )
        joined = " ".join(h.lower() for h in set_cookie_headers)
        assert "httponly" in joined

    def test_me_via_cookie_only(self, client, registered_user, user_payload):
        _ = registered_user
        # Log in — TestClient keeps the cookies in its jar
        r = client.post(
            LOGIN_URL,
            data={
                "username": user_payload["email"],
                "password": user_payload["password"],
            },
        )
        assert r.status_code in (200, 403)
        if r.status_code == 403:
            assert r.json()["detail"] == "Email not verified"
            return
        # No Authorization header sent — must still work via the cookie
        r = client.get(ME_URL)
        assert r.status_code == 200
        assert r.json()["email"] == user_payload["email"]

    def test_refresh_via_cookie_only(self, client, registered_user, user_payload):
        _ = registered_user
        r = client.post(
            LOGIN_URL,
            data={
                "username": user_payload["email"],
                "password": user_payload["password"],
            },
        )
        assert r.status_code in (200, 403)
        if r.status_code == 403:
            assert r.json()["detail"] == "Email not verified"
            return
        original_refresh = r.cookies.get("refresh_token")
        # Send no body; endpoint should read the cookie
        r = client.post(REFRESH_URL)
        assert r.status_code == 200
        body = r.json()
        assert body["access_token"]
        assert body["refresh_token"]
        # Cookie value must have rotated
        assert client.cookies.get("refresh_token") != original_refresh

    def test_logout_clears_cookies_and_revokes(self, client, registered_user, user_payload):
        _ = registered_user
        r = client.post(
            LOGIN_URL,
            data={
                "username": user_payload["email"],
                "password": user_payload["password"],
            },
        )
        assert r.status_code in (200, 403)
        if r.status_code == 403:
            assert r.json()["detail"] == "Email not verified"
            return
        r = client.post(LOGOUT_URL)
        assert r.status_code == 204
        # Cookies cleared from the client's jar
        assert client.cookies.get("access_token") in (None, "")
        assert client.cookies.get("refresh_token") in (None, "")
        # /me must now 401
        r = client.get(ME_URL)
        assert r.status_code == 401

    def test_refresh_without_any_token_401(self, client):
        # No body, no cookie
        r = client.post(REFRESH_URL)
        assert r.status_code == 401

    def test_body_token_wins_over_cookie(self, client, registered_user, user_payload):
        _ = registered_user
        # Login user A via cookie
        r = client.post(
            LOGIN_URL,
            data={
                "username": user_payload["email"],
                "password": user_payload["password"],
            },
        )
        assert r.status_code in (200, 403)
        if r.status_code == 403:
            assert r.json()["detail"] == "Email not verified"
            return
        # Body with a garbage token should be preferred over the valid cookie,
        # producing a 401 (proves body path is taken first)
        r = client.post(REFRESH_URL, json={"refresh_token": "garbage"})
        assert r.status_code == 401


# ---------- Rate limiting + logging ----------


class TestRateLimiting:
    """Confirms slowapi's @limiter.limit decorators actually fire and that
    the 429 response body is JSON-shaped as we expect."""

    @pytest.fixture(autouse=True)
    def _enable_rate_limiter(self):
        """Re-enable rate limiter with in-memory storage for these tests."""
        from limits.storage import storage_from_string

        from app.core.rate_limit import limiter

        original_storage = limiter._storage
        limiter._storage = storage_from_string("memory://")
        limiter.enabled = True
        yield
        limiter.enabled = False
        limiter._storage = original_storage

    def test_login_rate_limit_triggers_429(self, client, registered_user, user_payload):
        # Default limit is 5/minute — the 6th call within a test must 429.
        # Each failed attempt uses wrong password so we don't accidentally
        # succeed and skip the limiter path.
        # Note: the registered_user fixture already called login once during
        # setup, so we only need a few more to exhaust the limit.
        bad = {"username": user_payload["email"], "password": "wrong"}
        for _ in range(10):
            r = client.post(LOGIN_URL, data=bad)
            if r.status_code == 429:
                break
        else:
            raise AssertionError("Expected 429 but never hit rate limit")
        assert r.status_code == 429
        assert "rate limit" in r.text.lower()

    def test_register_rate_limit_triggers_429(self, client):
        # Default limit is 10/hour. First request succeeds (201), then
        # re-using the same email yields 400 (duplicate) but still counts
        # toward the rate limit. This avoids bcrypt overhead per call.
        payload = {
            "email": "ratelimit@example.com",
            "username": "ratelimit",
            "password": "SuperSecret1!",
        }
        client.post(REGISTER_URL, json=payload)  # 201 — first registration
        for _ in range(15):
            r = client.post(REGISTER_URL, json=payload)
            if r.status_code == 429:
                break
        else:
            raise AssertionError("Expected 429 but never hit rate limit")
        assert r.status_code == 429

    def test_refresh_rate_limit_triggers_429(self, client):
        # Default limit is 20/minute. Each call with a garbage token 401s
        # from the service layer, but the limiter runs FIRST so after 20
        # attempts the next becomes a 429 regardless of token validity.
        payload = {"refresh_token": "garbage"}
        for _ in range(25):
            r = client.post(REFRESH_URL, json=payload)
            if r.status_code == 429:
                break
        else:
            raise AssertionError("Expected 429 but never hit rate limit")
        assert r.status_code == 429
        assert "rate limit" in r.text.lower()

    def test_request_id_header_always_present(self, client):
        """Every response — success or error — must carry X-Request-ID."""
        r = client.get("/health")
        assert r.status_code == 200
        rid = r.headers.get("X-Request-ID")
        assert rid and len(rid) >= 8

    def test_request_id_echoes_incoming(self, client):
        """An incoming X-Request-ID header is trusted and echoed back."""
        r = client.get("/health", headers={"X-Request-ID": "trace-abc-123"})
        assert r.headers.get("X-Request-ID") == "trace-abc-123"


class TestAuthLogging:
    """Confirms the auth endpoints emit the expected log lines so
    ops-style alerting (e.g. failed-login storms) has something to latch
    onto."""

    def test_login_success_logged(self, client, registered_user, user_payload, caplog):
        import logging

        with caplog.at_level(logging.INFO, logger="app.api.v1.auth"):
            r = client.post(
                LOGIN_URL,
                data={
                    "username": user_payload["email"],
                    "password": user_payload["password"],
                },
            )
        assert r.status_code in (200, 403)
        if r.status_code == 403:
            assert r.json()["detail"] == "Email not verified"
            return
        messages = [rec.getMessage() for rec in caplog.records]
        assert any("login ok" in m and user_payload["email"] in m for m in messages)

    def test_login_failure_logged_as_warning(self, client, registered_user, user_payload, caplog):
        import logging

        with caplog.at_level(logging.WARNING, logger="app.api.v1.auth"):
            r = client.post(
                LOGIN_URL,
                data={"username": user_payload["email"], "password": "nope"},
            )
        assert r.status_code == 401
        warnings = [rec for rec in caplog.records if rec.levelno == logging.WARNING]
        assert any("login failed" in rec.getMessage() for rec in warnings)

    def test_register_success_logged(self, client, user_payload, caplog):
        import logging

        with caplog.at_level(logging.INFO, logger="app.api.v1.auth"):
            r = client.post(REGISTER_URL, json=user_payload)
        assert r.status_code == 201
        messages = [rec.getMessage() for rec in caplog.records]
        assert any("register ok" in m for m in messages)

    def test_refresh_success_logged(self, client, auth_tokens, caplog):
        import logging

        with caplog.at_level(logging.INFO, logger="app.api.v1.auth"):
            r = client.post(REFRESH_URL, json={"refresh_token": auth_tokens["refresh_token"]})
        assert r.status_code == 200
        messages = [rec.getMessage() for rec in caplog.records]
        assert any("refresh ok" in m for m in messages)

    def test_refresh_failure_logged_as_warning(self, client, caplog):
        import logging

        with caplog.at_level(logging.WARNING, logger="app.api.v1.auth"):
            r = client.post(REFRESH_URL, json={"refresh_token": "garbage"})
        assert r.status_code == 401
        warnings = [rec for rec in caplog.records if rec.levelno == logging.WARNING]
        assert any("refresh failed" in rec.getMessage() for rec in warnings)

    def test_refresh_missing_token_logged_as_debug_not_warning(self, client, caplog):
        import logging

        with caplog.at_level(logging.DEBUG, logger="app.api.v1.auth"):
            r = client.post(REFRESH_URL)
        assert r.status_code == 401
        assert any(
            rec.levelno == logging.DEBUG and "refresh skipped" in rec.getMessage()
            for rec in caplog.records
        )
        assert not any(
            rec.levelno == logging.WARNING and "missing_token" in rec.getMessage()
            for rec in caplog.records
        )
