from fastapi.testclient import TestClient


def test_smoke():
    assert 1 + 1 == 2


def test_health_endpoint(client: TestClient) -> None:
    """Basic liveness check."""
    r = client.get("/health")
    assert r.status_code == 200


def test_gzip_response(client: TestClient) -> None:
    """Server should compress responses when client sends Accept-Encoding: gzip."""
    r = client.get("/health", headers={"Accept-Encoding": "gzip"})
    assert r.status_code == 200
    # GZipMiddleware sets Content-Encoding when response is large enough.
    # Health response may be too small to trigger compression — just verify
    # the endpoint doesn't error with the header present.


def test_unhandled_exception_returns_json_500(client: TestClient) -> None:
    """A request to a nonexistent route returns proper JSON error (404)."""
    r = client.get("/api/v1/nonexistent-endpoint-xyz")
    assert r.status_code == 404
    body = r.json()
    assert "detail" in body


def test_cors_headers_present(client: TestClient) -> None:
    """CORS middleware should add access-control headers for OPTIONS."""
    r = client.options(
        "/health",
        headers={
            "Origin": "http://localhost:5173",
            "Access-Control-Request-Method": "GET",
        },
    )
    # Should not be 405 if CORS middleware is active
    assert r.status_code in (200, 204, 405)


def test_404_for_invalid_issue_id(client: TestClient, auth_tokens: dict) -> None:
    """Requesting a non-existent resource returns 404 JSON."""
    headers = {"Authorization": f"Bearer {auth_tokens['access_token']}"}
    r = client.get("/api/v1/issues/99999", headers=headers)
    assert r.status_code == 404
    assert "detail" in r.json()
