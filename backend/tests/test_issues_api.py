from __future__ import annotations

from fastapi.testclient import TestClient


def _auth_header(tokens: dict) -> dict[str, str]:
    return {"Authorization": f"Bearer {tokens['access_token']}"}


def test_issues_requires_auth(client: TestClient) -> None:
    r = client.get("/api/v1/issues")
    assert r.status_code == 401


def _get_user_id(client: TestClient, tokens: dict) -> str:
    r = client.get("/api/v1/auth/me", headers=_auth_header(tokens))
    assert r.status_code == 200
    return r.json()["id"]


def test_create_get_update_delete_issue(
    client: TestClient, auth_tokens: dict, user_payload: dict
) -> None:
    user_id = _get_user_id(client, auth_tokens)
    # Create
    payload = {
        "title": "Broken login button",
        "description": "Login button does nothing on click",
        "status": "open",
        "priority": "high",
        "assignee_id": user_id,
    }
    r = client.post("/api/v1/issues", json=payload, headers=_auth_header(auth_tokens))
    assert r.status_code == 201, r.text
    created = r.json()
    assert created["id"] > 0
    assert created["title"] == payload["title"]
    assert created["priority"] == payload["priority"]
    assert created["status"] == payload["status"]
    assert created["created_by"]

    issue_id = created["id"]

    # Get
    r = client.get(f"/api/v1/issues/{issue_id}", headers=_auth_header(auth_tokens))
    assert r.status_code == 200, r.text
    fetched = r.json()
    assert fetched["id"] == issue_id
    assert fetched["title"] == payload["title"]

    # Patch
    patch = {"title": "Broken login button (Safari)", "status": "in_progress"}
    r = client.patch(f"/api/v1/issues/{issue_id}", json=patch, headers=_auth_header(auth_tokens))
    assert r.status_code == 200, r.text
    updated = r.json()
    assert updated["title"] == patch["title"]
    assert updated["status"] == patch["status"]

    # List + search
    r = client.get("/api/v1/issues?q=Safari", headers=_auth_header(auth_tokens))
    assert r.status_code == 200, r.text
    items = r.json()
    assert any(i["id"] == issue_id for i in items)

    # Delete
    r = client.delete(f"/api/v1/issues/{issue_id}", headers=_auth_header(auth_tokens))
    assert r.status_code == 204, r.text

    # Get after delete
    r = client.get(f"/api/v1/issues/{issue_id}", headers=_auth_header(auth_tokens))
    assert r.status_code == 404


def test_list_filters_by_status_priority(client: TestClient, auth_tokens: dict) -> None:
    user_id = _get_user_id(client, auth_tokens)
    # Create 2 issues with different status/priority
    a = {
        "title": "Issue A",
        "description": "Description A",
        "status": "open",
        "priority": "low",
        "assignee_id": user_id,
    }
    b = {
        "title": "Issue B",
        "description": "Description B",
        "status": "closed",
        "priority": "critical",
        "assignee_id": user_id,
    }

    r = client.post("/api/v1/issues", json=a, headers=_auth_header(auth_tokens))
    assert r.status_code == 201
    id_a = r.json()["id"]
    r = client.post("/api/v1/issues", json=b, headers=_auth_header(auth_tokens))
    assert r.status_code == 201
    id_b = r.json()["id"]

    r = client.get("/api/v1/issues?status=open", headers=_auth_header(auth_tokens))
    assert r.status_code == 200
    ids = {i["id"] for i in r.json()}
    assert id_a in ids
    assert id_b not in ids

    r = client.get("/api/v1/issues?priority=critical", headers=_auth_header(auth_tokens))
    assert r.status_code == 200
    ids = {i["id"] for i in r.json()}
    assert id_b in ids
    assert id_a not in ids


def test_invalid_issue_status_transition_returns_422(client: TestClient, auth_tokens: dict) -> None:
    user_id = _get_user_id(client, auth_tokens)
    payload = {
        "title": "Workflow test",
        "description": "Workflow test description",
        "status": "open",
        "priority": "medium",
        "assignee_id": user_id,
    }
    r = client.post("/api/v1/issues", json=payload, headers=_auth_header(auth_tokens))
    assert r.status_code == 201
    issue_id = r.json()["id"]

    # Open -> Closed is allowed
    r = client.patch(
        f"/api/v1/issues/{issue_id}",
        json={"status": "closed"},
        headers=_auth_header(auth_tokens),
    )
    assert r.status_code == 200
    assert r.json()["status"] == "closed"

    # Closed -> In Progress is NOT allowed
    r = client.patch(
        f"/api/v1/issues/{issue_id}",
        json={"status": "in_progress"},
        headers=_auth_header(auth_tokens),
    )
    assert r.status_code == 422
    body = r.json()
    assert body["detail"]["message"] == "Invalid status transition"
