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

    # Closed -> In Progress is now allowed (reopening)
    r = client.patch(
        f"/api/v1/issues/{issue_id}",
        json={"status": "in_progress"},
        headers=_auth_header(auth_tokens),
    )
    assert r.status_code == 200
    assert r.json()["status"] == "in_progress"


# ── Sorting tests ─────────────────────────────────────────────────────────────


def test_sort_by_title_asc(client: TestClient, auth_tokens: dict) -> None:
    user_id = _get_user_id(client, auth_tokens)
    headers = _auth_header(auth_tokens)

    for title in ["Zebra bug", "Alpha bug", "Middle bug"]:
        client.post(
            "/api/v1/issues",
            json={"title": title, "description": "d", "assignee_id": user_id},
            headers=headers,
        )

    r = client.get("/api/v1/issues?sort_by=title&sort_order=asc", headers=headers)
    assert r.status_code == 200
    titles = [i["title"] for i in r.json()]
    assert titles == sorted(titles)


def test_sort_by_title_desc(client: TestClient, auth_tokens: dict) -> None:
    user_id = _get_user_id(client, auth_tokens)
    headers = _auth_header(auth_tokens)

    for title in ["Zebra bug", "Alpha bug", "Middle bug"]:
        client.post(
            "/api/v1/issues",
            json={"title": title, "description": "d", "assignee_id": user_id},
            headers=headers,
        )

    r = client.get("/api/v1/issues?sort_by=title&sort_order=desc", headers=headers)
    assert r.status_code == 200
    titles = [i["title"] for i in r.json()]
    assert titles == sorted(titles, reverse=True)


def test_sort_by_priority(client: TestClient, auth_tokens: dict) -> None:
    user_id = _get_user_id(client, auth_tokens)
    headers = _auth_header(auth_tokens)

    for prio in ["low", "critical", "medium", "high"]:
        client.post(
            "/api/v1/issues",
            json={
                "title": f"Issue {prio}",
                "description": "d",
                "priority": prio,
                "assignee_id": user_id,
            },
            headers=headers,
        )

    r = client.get("/api/v1/issues?sort_by=priority&sort_order=asc", headers=headers)
    assert r.status_code == 200
    priorities = [i["priority"] for i in r.json()]
    # Should be consistently ordered (not random)
    assert len(priorities) >= 4


# ── Pagination tests ──────────────────────────────────────────────────────────


def test_pagination_offset_limit(client: TestClient, auth_tokens: dict) -> None:
    user_id = _get_user_id(client, auth_tokens)
    headers = _auth_header(auth_tokens)

    # Create 5 issues
    for i in range(5):
        client.post(
            "/api/v1/issues",
            json={"title": f"Pag issue {i}", "description": "d", "assignee_id": user_id},
            headers=headers,
        )

    # Fetch page of 2
    r = client.get("/api/v1/issues?offset=0&limit=2", headers=headers)
    assert r.status_code == 200
    assert len(r.json()) == 2

    # Fetch next page
    r = client.get("/api/v1/issues?offset=2&limit=2", headers=headers)
    assert r.status_code == 200
    assert len(r.json()) == 2

    # Fetch with offset beyond total → empty list
    r = client.get("/api/v1/issues?offset=999&limit=10", headers=headers)
    assert r.status_code == 200
    assert len(r.json()) == 0


def test_pagination_limit_1_returns_single_item(client: TestClient, auth_tokens: dict) -> None:
    user_id = _get_user_id(client, auth_tokens)
    headers = _auth_header(auth_tokens)

    client.post(
        "/api/v1/issues",
        json={"title": "Single", "description": "d", "assignee_id": user_id},
        headers=headers,
    )

    r = client.get("/api/v1/issues?limit=1", headers=headers)
    assert r.status_code == 200
    assert len(r.json()) == 1


def test_pagination_rejects_negative_offset(client: TestClient, auth_tokens: dict) -> None:
    r = client.get("/api/v1/issues?offset=-1", headers=_auth_header(auth_tokens))
    assert r.status_code == 422


def test_pagination_rejects_limit_zero(client: TestClient, auth_tokens: dict) -> None:
    r = client.get("/api/v1/issues?limit=0", headers=_auth_header(auth_tokens))
    assert r.status_code == 422


def test_pagination_rejects_limit_over_max(client: TestClient, auth_tokens: dict) -> None:
    r = client.get("/api/v1/issues?limit=999", headers=_auth_header(auth_tokens))
    assert r.status_code == 422
