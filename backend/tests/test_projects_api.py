"""Tests for the projects API."""

from __future__ import annotations

from fastapi.testclient import TestClient


def _auth_header(tokens: dict) -> dict[str, str]:
    return {"Authorization": f"Bearer {tokens['access_token']}"}


def _get_user_id(client: TestClient, tokens: dict) -> str:
    r = client.get("/api/v1/auth/me", headers=_auth_header(tokens))
    assert r.status_code == 200
    return r.json()["id"]


def test_projects_requires_auth(client: TestClient) -> None:
    r = client.get("/api/v1/projects")
    assert r.status_code == 401


def test_create_list_get_update_delete_project(client: TestClient, auth_tokens: dict) -> None:
    headers = _auth_header(auth_tokens)

    # Create
    payload = {"title": "My Project", "description": "A test project"}
    r = client.post("/api/v1/projects", json=payload, headers=headers)
    assert r.status_code == 201, r.text
    created = r.json()
    assert created["title"] == "My Project"
    assert created["description"] == "A test project"
    assert len(created["members"]) == 1  # creator auto-added
    project_id = created["id"]

    # List
    r = client.get("/api/v1/projects", headers=headers)
    assert r.status_code == 200
    projects = r.json()
    assert any(p["id"] == project_id for p in projects)

    # Get
    r = client.get(f"/api/v1/projects/{project_id}", headers=headers)
    assert r.status_code == 200
    assert r.json()["id"] == project_id

    # Update
    r = client.patch(
        f"/api/v1/projects/{project_id}",
        json={"title": "Updated Project"},
        headers=headers,
    )
    assert r.status_code == 200
    assert r.json()["title"] == "Updated Project"

    # Delete
    r = client.delete(f"/api/v1/projects/{project_id}", headers=headers)
    assert r.status_code == 204

    # Get after delete → 404
    r = client.get(f"/api/v1/projects/{project_id}", headers=headers)
    assert r.status_code == 404


def test_project_not_found(client: TestClient, auth_tokens: dict) -> None:
    r = client.get("/api/v1/projects/9999", headers=_auth_header(auth_tokens))
    assert r.status_code == 404


def test_create_issue_in_project(client: TestClient, auth_tokens: dict) -> None:
    headers = _auth_header(auth_tokens)
    user_id = _get_user_id(client, auth_tokens)

    # Create project
    r = client.post(
        "/api/v1/projects",
        json={"title": "Issue Project"},
        headers=headers,
    )
    assert r.status_code == 201
    project_id = r.json()["id"]

    # Create issue linked to project
    issue_payload = {
        "title": "Bug in project",
        "description": "Something broke",
        "assignee_id": user_id,
        "project_id": project_id,
    }
    r = client.post("/api/v1/issues", json=issue_payload, headers=headers)
    assert r.status_code == 201
    assert r.json()["project_id"] == project_id

    # List issues filtered by project
    r = client.get(f"/api/v1/issues?project_id={project_id}", headers=headers)
    assert r.status_code == 200
    assert len(r.json()) >= 1
