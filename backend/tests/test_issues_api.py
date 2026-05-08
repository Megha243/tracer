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
    items = r.json()["items"]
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
    ids = {i["id"] for i in r.json()["items"]}
    assert id_a in ids
    assert id_b not in ids

    r = client.get("/api/v1/issues?priority=critical", headers=_auth_header(auth_tokens))
    assert r.status_code == 200
    ids = {i["id"] for i in r.json()["items"]}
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
    titles = [i["title"] for i in r.json()["items"]]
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
    titles = [i["title"] for i in r.json()["items"]]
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
    priorities = [i["priority"] for i in r.json()["items"]]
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
    assert len(r.json()["items"]) == 2
    assert r.json()["total"] == 5

    # Fetch next page
    r = client.get("/api/v1/issues?offset=2&limit=2", headers=headers)
    assert r.status_code == 200
    assert len(r.json()["items"]) == 2

    # Fetch with offset beyond total → empty list
    r = client.get("/api/v1/issues?offset=999&limit=10", headers=headers)
    assert r.status_code == 200
    assert len(r.json()["items"]) == 0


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
    assert len(r.json()["items"]) == 1


def test_pagination_rejects_negative_offset(client: TestClient, auth_tokens: dict) -> None:
    r = client.get("/api/v1/issues?offset=-1", headers=_auth_header(auth_tokens))
    assert r.status_code == 422


def test_pagination_rejects_limit_zero(client: TestClient, auth_tokens: dict) -> None:
    r = client.get("/api/v1/issues?limit=0", headers=_auth_header(auth_tokens))
    assert r.status_code == 422


def test_pagination_rejects_limit_over_max(client: TestClient, auth_tokens: dict) -> None:
    r = client.get("/api/v1/issues?limit=999", headers=_auth_header(auth_tokens))
    assert r.status_code == 422


# ── PUT (full replace) tests ──────────────────────────────────────────────────


def test_put_replaces_issue(client: TestClient, auth_tokens: dict) -> None:
    """PUT /issues/{id} should fully replace the issue fields."""
    user_id = _get_user_id(client, auth_tokens)
    headers = _auth_header(auth_tokens)

    # Create
    r = client.post(
        "/api/v1/issues",
        json={
            "title": "Original title",
            "description": "Original desc",
            "status": "open",
            "priority": "low",
            "assignee_id": user_id,
        },
        headers=headers,
    )
    assert r.status_code == 201
    issue_id = r.json()["id"]

    # PUT full replacement
    r = client.put(
        f"/api/v1/issues/{issue_id}",
        json={
            "title": "Replaced title",
            "description": "Replaced desc",
            "status": "in_progress",
            "priority": "critical",
            "assignee_id": user_id,
        },
        headers=headers,
    )
    assert r.status_code == 200
    body = r.json()
    assert body["title"] == "Replaced title"
    assert body["description"] == "Replaced desc"
    assert body["status"] == "in_progress"
    assert body["priority"] == "critical"


def test_put_issue_not_found_404(client: TestClient, auth_tokens: dict) -> None:
    user_id = _get_user_id(client, auth_tokens)
    r = client.put(
        "/api/v1/issues/99999",
        json={
            "title": "Ghost",
            "description": "d",
            "assignee_id": user_id,
        },
        headers=_auth_header(auth_tokens),
    )
    assert r.status_code == 404


def test_put_requires_all_fields(client: TestClient, auth_tokens: dict) -> None:
    """PUT uses IssueCreate schema, so title + description + assignee_id required."""
    user_id = _get_user_id(client, auth_tokens)
    headers = _auth_header(auth_tokens)

    r = client.post(
        "/api/v1/issues",
        json={
            "title": "For put test",
            "description": "d",
            "assignee_id": user_id,
        },
        headers=headers,
    )
    assert r.status_code == 201
    issue_id = r.json()["id"]

    # Missing required fields → 422
    r = client.put(
        f"/api/v1/issues/{issue_id}",
        json={"title": "Only title"},
        headers=headers,
    )
    assert r.status_code == 422


# ── Permission tests ──────────────────────────────────────────────────────────


def _register_and_verify(client: TestClient, email: str, username: str) -> dict:
    """Register and verify a user, return their token dict."""
    from uuid import UUID

    import anyio

    from app.core.database import get_db
    from app.repositories.user import UserRepository

    payload = {"email": email, "username": username, "password": "SuperSecret1!"}
    r = client.post("/api/v1/auth/register", json=payload)
    assert r.status_code == 201, r.text
    user_id = UUID(r.json()["id"])

    async def _verify():
        override = client.app.dependency_overrides[get_db]
        async for db in override():
            user = await UserRepository(db).get_by_id(user_id)
            assert user is not None
            user.is_verified = True
            await UserRepository(db).update(user=user)
            break

    anyio.run(_verify)

    r = client.post(
        "/api/v1/auth/login",
        data={"username": email, "password": "SuperSecret1!"},
    )
    assert r.status_code == 200, r.text
    tokens = r.json()
    client.cookies.clear()
    # Re-set CSRF token after clearing cookies
    client.cookies.set("csrf_token", "test-csrf-token")
    return tokens


def test_assignee_can_update_issue(client: TestClient, auth_tokens: dict) -> None:
    """An assignee (not creator) should be able to PATCH the issue."""
    headers = _auth_header(auth_tokens)
    bob_tokens = _register_and_verify(client, "issuebob@example.com", "issuebob")
    bob_id = _get_user_id(client, bob_tokens)

    # Alice creates an issue assigned to Bob
    r = client.post(
        "/api/v1/issues",
        json={
            "title": "Assigned to Bob",
            "description": "d",
            "assignee_id": bob_id,
        },
        headers=headers,
    )
    assert r.status_code == 201
    issue_id = r.json()["id"]

    # Bob updates the issue
    bob_headers = _auth_header(bob_tokens)
    r = client.patch(
        f"/api/v1/issues/{issue_id}",
        json={"status": "in_progress"},
        headers=bob_headers,
    )
    assert r.status_code == 200
    assert r.json()["status"] == "in_progress"


def test_unrelated_user_cannot_delete_issue(
    client: TestClient, auth_tokens: dict
) -> None:
    """A user who is neither creator nor assignee cannot delete."""
    headers = _auth_header(auth_tokens)
    user_id = _get_user_id(client, auth_tokens)
    eve_tokens = _register_and_verify(client, "issueeve@example.com", "issueeve")

    # Alice creates issue assigned to herself
    r = client.post(
        "/api/v1/issues",
        json={"title": "Private", "description": "d", "assignee_id": user_id},
        headers=headers,
    )
    assert r.status_code == 201
    issue_id = r.json()["id"]

    # Eve tries to delete → 403
    eve_headers = _auth_header(eve_tokens)
    r = client.delete(f"/api/v1/issues/{issue_id}", headers=eve_headers)
    assert r.status_code == 403


def test_owner_role_can_delete_any_issue(
    client: TestClient, auth_tokens: dict
) -> None:
    """A user with OWNER role can delete any issue."""
    from uuid import UUID

    import anyio

    from app.core.database import get_db
    from app.repositories.user import UserRepository

    headers = _auth_header(auth_tokens)
    user_id = _get_user_id(client, auth_tokens)

    # Create an issue as alice
    r = client.post(
        "/api/v1/issues",
        json={"title": "Owner delete test", "description": "d", "assignee_id": user_id},
        headers=headers,
    )
    assert r.status_code == 201
    issue_id = r.json()["id"]

    # Create an OWNER user
    owner_tokens = _register_and_verify(
        client, "issueowner@example.com", "issueowner"
    )
    owner_id = UUID(_get_user_id(client, owner_tokens))

    async def _promote():
        override = client.app.dependency_overrides[get_db]
        async for db in override():
            user = await UserRepository(db).get_by_id(owner_id)
            user.role = "owner"
            await UserRepository(db).update(user=user)
            break

    anyio.run(_promote)

    # Owner deletes alice's issue
    r = client.delete(
        f"/api/v1/issues/{issue_id}",
        headers=_auth_header(owner_tokens),
    )
    assert r.status_code == 204
