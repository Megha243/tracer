from __future__ import annotations

from fastapi.testclient import TestClient


def _auth_header(tokens: dict) -> dict[str, str]:
    return {"Authorization": f"Bearer {tokens['access_token']}"}


def _get_user_id(client: TestClient, tokens: dict) -> str:
    r = client.get("/api/v1/auth/me", headers=_auth_header(tokens))
    assert r.status_code == 200
    return r.json()["id"]


def _create_issue(client: TestClient, tokens: dict) -> int:
    user_id = _get_user_id(client, tokens)
    payload = {
        "title": "Issue for comments",
        "description": "Test issue description",
        "status": "open",
        "priority": "medium",
        "assignee_id": user_id,
    }
    r = client.post("/api/v1/issues", json=payload, headers=_auth_header(tokens))
    assert r.status_code == 201, r.text
    return r.json()["id"]


def test_comments_requires_auth(client: TestClient) -> None:
    r = client.get("/api/v1/issues/1/comments")
    assert r.status_code == 401


def test_list_comments_404_if_issue_missing(client: TestClient, auth_tokens: dict) -> None:
    r = client.get("/api/v1/issues/999/comments", headers=_auth_header(auth_tokens))
    assert r.status_code == 404


def test_create_comment_404_if_issue_missing(client: TestClient, auth_tokens: dict) -> None:
    r = client.post(
        "/api/v1/issues/999/comments",
        json={"body": "hello"},
        headers=_auth_header(auth_tokens),
    )
    assert r.status_code == 404


def test_create_and_list_comments_for_issue(client: TestClient, auth_tokens: dict) -> None:
    issue_id = _create_issue(client, auth_tokens)

    r = client.get(f"/api/v1/issues/{issue_id}/comments", headers=_auth_header(auth_tokens))
    assert r.status_code == 200
    assert r.json() == []

    r = client.post(
        f"/api/v1/issues/{issue_id}/comments",
        json={"body": "First comment"},
        headers=_auth_header(auth_tokens),
    )
    assert r.status_code == 201, r.text
    created = r.json()
    assert created["id"] > 0
    assert created["issue_id"] == issue_id
    assert created["author_id"]
    assert created["body"] == "First comment"

    r = client.post(
        f"/api/v1/issues/{issue_id}/comments",
        json={"body": "Second comment"},
        headers=_auth_header(auth_tokens),
    )
    assert r.status_code == 201

    r = client.get(f"/api/v1/issues/{issue_id}/comments", headers=_auth_header(auth_tokens))
    assert r.status_code == 200
    items = r.json()
    assert [c["body"] for c in items] == ["First comment", "Second comment"]


def test_list_comments_pagination(client: TestClient, auth_tokens: dict) -> None:
    issue_id = _create_issue(client, auth_tokens)
    for i in range(5):
        r = client.post(
            f"/api/v1/issues/{issue_id}/comments",
            json={"body": f"c{i}"},
            headers=_auth_header(auth_tokens),
        )
        assert r.status_code == 201

    r = client.get(
        f"/api/v1/issues/{issue_id}/comments?offset=1&limit=2",
        headers=_auth_header(auth_tokens),
    )
    assert r.status_code == 200
    assert [c["body"] for c in r.json()] == ["c1", "c2"]
