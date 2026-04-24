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
        r = client.post(
            LOGIN_URL,
            data={
                "username": user_payload["email"],
                "password": user_payload["password"],
            },
        )
        assert r.status_code == 200
        body = r.json()
        assert body["token_type"] == "bearer"
        assert body["access_token"]
        assert body["refresh_token"]
        assert body["access_token"] != body["refresh_token"]

    def test_login_wrong_password(self, client, registered_user, user_payload):
        r = client.post(
            LOGIN_URL,
            data={"username": user_payload["email"], "password": "wrong-password"},
        )
        assert r.status_code == 401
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
        r = client.post(
            REFRESH_URL, json={"refresh_token": auth_tokens["refresh_token"]}
        )
        assert r.status_code == 200
        body = r.json()
        assert body["access_token"] != auth_tokens["access_token"]
        assert body["refresh_token"] != auth_tokens["refresh_token"]

    def test_old_refresh_token_is_revoked_after_use(self, client, auth_tokens):
        # First use succeeds
        r1 = client.post(
            REFRESH_URL, json={"refresh_token": auth_tokens["refresh_token"]}
        )
        assert r1.status_code == 200
        # Second use of the SAME token must fail (rotation)
        r2 = client.post(
            REFRESH_URL, json={"refresh_token": auth_tokens["refresh_token"]}
        )
        assert r2.status_code == 401

    def test_refresh_with_garbage_token(self, client):
        r = client.post(REFRESH_URL, json={"refresh_token": "not-a-jwt"})
        assert r.status_code == 401

    def test_refresh_with_access_token_rejected(self, client, auth_tokens):
        # Access token should NOT work on /refresh (type claim enforced)
        r = client.post(
            REFRESH_URL, json={"refresh_token": auth_tokens["access_token"]}
        )
        assert r.status_code == 401


# ---------- Logout ----------


class TestLogout:
    def test_logout_returns_204(self, client, auth_tokens):
        r = client.post(
            LOGOUT_URL, json={"refresh_token": auth_tokens["refresh_token"]}
        )
        assert r.status_code == 204

    def test_refresh_after_logout_fails(self, client, auth_tokens):
        # Logout
        r = client.post(
            LOGOUT_URL, json={"refresh_token": auth_tokens["refresh_token"]}
        )
        assert r.status_code == 204
        # Now the refresh token must be rejected
        r = client.post(
            REFRESH_URL, json={"refresh_token": auth_tokens["refresh_token"]}
        )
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
        r = client.post(
            LOGIN_URL,
            data={
                "username": user_payload["email"],
                "password": user_payload["password"],
            },
        )
        assert r.status_code == 200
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
        # Log in — TestClient keeps the cookies in its jar
        r = client.post(
            LOGIN_URL,
            data={
                "username": user_payload["email"],
                "password": user_payload["password"],
            },
        )
        assert r.status_code == 200
        # No Authorization header sent — must still work via the cookie
        r = client.get(ME_URL)
        assert r.status_code == 200
        assert r.json()["email"] == user_payload["email"]

    def test_refresh_via_cookie_only(self, client, registered_user, user_payload):
        r = client.post(
            LOGIN_URL,
            data={
                "username": user_payload["email"],
                "password": user_payload["password"],
            },
        )
        assert r.status_code == 200
        original_refresh = r.cookies.get("refresh_token")
        # Send no body; endpoint should read the cookie
        r = client.post(REFRESH_URL)
        assert r.status_code == 200
        body = r.json()
        assert body["access_token"]
        assert body["refresh_token"]
        # Cookie value must have rotated
        assert client.cookies.get("refresh_token") != original_refresh

    def test_logout_clears_cookies_and_revokes(
        self, client, registered_user, user_payload
    ):
        r = client.post(
            LOGIN_URL,
            data={
                "username": user_payload["email"],
                "password": user_payload["password"],
            },
        )
        assert r.status_code == 200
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
        # Login user A via cookie
        r = client.post(
            LOGIN_URL,
            data={
                "username": user_payload["email"],
                "password": user_payload["password"],
            },
        )
        assert r.status_code == 200
        # Body with a garbage token should be preferred over the valid cookie,
        # producing a 401 (proves body path is taken first)
        r = client.post(REFRESH_URL, json={"refresh_token": "garbage"})
        assert r.status_code == 401
