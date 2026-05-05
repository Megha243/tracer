import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";

import { API_BASE, server } from "../test/server";
import * as projectsApi from "./projects";

const sampleProject = {
  id: 1,
  title: "Test Project",
  description: "A test",
  created_by: "uuid-1",
  created_at: "2026-05-05T00:00:00Z",
  updated_at: "2026-05-05T00:00:00Z",
  members: [],
  issue_count: 0,
  is_pinned: false,
};

const sampleIssue = {
  id: 10,
  title: "Issue",
  description: "desc",
  status: "open",
  priority: "medium",
  assignee_id: null,
  created_by: "uuid-1",
  project_id: 1,
  tags: [],
  created_at: "2026-05-05T00:00:00Z",
  updated_at: "2026-05-05T00:00:00Z",
};

const sampleInvitation = {
  id: 1,
  project_id: 1,
  invitee_email: "new@example.com",
  invitee_id: null,
  invited_by: "uuid-1",
  inviter_name: "alice",
  project_title: "Test Project",
  token: "invite-token-123",
  status: "pending",
  created_at: "2026-05-05T00:00:00Z",
  resolved_at: null,
};

const sampleTag = { id: 1, project_id: 1, name: "bug" };

describe("projectsApi", () => {
  // ---- Project CRUD ----

  it("listProjects returns array", async () => {
    server.use(
      http.get(`${API_BASE}/projects`, () => HttpResponse.json([sampleProject])),
    );
    const result = await projectsApi.listProjects();
    expect(result).toEqual([sampleProject]);
  });

  it("getProject fetches by ID", async () => {
    server.use(
      http.get(`${API_BASE}/projects/1`, () => HttpResponse.json(sampleProject)),
    );
    const result = await projectsApi.getProject(1);
    expect(result.id).toBe(1);
  });

  it("createProject POSTs payload", async () => {
    let receivedBody: unknown = null;
    server.use(
      http.post(`${API_BASE}/projects`, async ({ request }) => {
        receivedBody = await request.json();
        return HttpResponse.json(sampleProject, { status: 201 });
      }),
    );
    await projectsApi.createProject({ title: "New", description: "Desc" });
    expect(receivedBody).toEqual({ title: "New", description: "Desc" });
  });

  it("updateProject PATCHes by ID", async () => {
    let receivedBody: unknown = null;
    server.use(
      http.patch(`${API_BASE}/projects/1`, async ({ request }) => {
        receivedBody = await request.json();
        return HttpResponse.json({ ...sampleProject, title: "Updated" });
      }),
    );
    const result = await projectsApi.updateProject(1, { title: "Updated" });
    expect(result.title).toBe("Updated");
    expect(receivedBody).toEqual({ title: "Updated" });
  });

  it("deleteProject sends DELETE", async () => {
    let called = false;
    server.use(
      http.delete(`${API_BASE}/projects/1`, () => {
        called = true;
        return new HttpResponse(null, { status: 204 });
      }),
    );
    await projectsApi.deleteProject(1);
    expect(called).toBe(true);
  });

  // ---- Pin / Unpin ----

  it("pinProject POSTs to /projects/:id/pin", async () => {
    let called = false;
    server.use(
      http.post(`${API_BASE}/projects/1/pin`, () => {
        called = true;
        return new HttpResponse(null, { status: 204 });
      }),
    );
    await projectsApi.pinProject(1);
    expect(called).toBe(true);
  });

  it("unpinProject DELETEs /projects/:id/pin", async () => {
    let called = false;
    server.use(
      http.delete(`${API_BASE}/projects/1/pin`, () => {
        called = true;
        return new HttpResponse(null, { status: 204 });
      }),
    );
    await projectsApi.unpinProject(1);
    expect(called).toBe(true);
  });

  // ---- Project Issues ----

  it("listProjectIssues filters by project_id", async () => {
    let receivedUrl = "";
    server.use(
      http.get(`${API_BASE}/issues`, ({ request }) => {
        receivedUrl = request.url;
        return HttpResponse.json({ items: [sampleIssue], total: 1, offset: 0, limit: 100 });
      }),
    );
    const result = await projectsApi.listProjectIssues(1);
    expect(result).toEqual([sampleIssue]);
    const url = new URL(receivedUrl);
    expect(url.searchParams.get("project_id")).toBe("1");
  });

  it("createProjectIssue includes project_id in payload", async () => {
    let receivedBody: Record<string, unknown> = {};
    server.use(
      http.post(`${API_BASE}/issues`, async ({ request }) => {
        receivedBody = (await request.json()) as Record<string, unknown>;
        return HttpResponse.json(sampleIssue, { status: 201 });
      }),
    );
    await projectsApi.createProjectIssue(1, {
      title: "New",
      description: "desc",
      status: "open",
      priority: "medium",
      assignee_id: "",
    });
    expect(receivedBody.project_id).toBe(1);
  });

  it("updateProjectIssue PATCHes by issue ID", async () => {
    let receivedBody: unknown = null;
    server.use(
      http.patch(`${API_BASE}/issues/10`, async ({ request }) => {
        receivedBody = await request.json();
        return HttpResponse.json(sampleIssue);
      }),
    );
    await projectsApi.updateProjectIssue(1, 10, { title: "Updated" });
    expect(receivedBody).toEqual({ title: "Updated" });
  });

  it("deleteProjectIssue DELETEs by issue ID", async () => {
    let called = false;
    server.use(
      http.delete(`${API_BASE}/issues/10`, () => {
        called = true;
        return new HttpResponse(null, { status: 204 });
      }),
    );
    await projectsApi.deleteProjectIssue(1, 10);
    expect(called).toBe(true);
  });

  // ---- Members ----

  it("removeProjectMember sends DELETE with user_id", async () => {
    let receivedBody: unknown = null;
    server.use(
      http.delete(`${API_BASE}/projects/1/members`, async ({ request }) => {
        receivedBody = await request.json();
        return new HttpResponse(null, { status: 204 });
      }),
    );
    await projectsApi.removeProjectMember(1, "user-uuid");
    expect(receivedBody).toEqual({ user_id: "user-uuid" });
  });

  // ---- Invitations ----

  it("inviteProjectMember POSTs email", async () => {
    let receivedBody: unknown = null;
    server.use(
      http.post(`${API_BASE}/projects/1/invitations`, async ({ request }) => {
        receivedBody = await request.json();
        return HttpResponse.json(sampleInvitation, { status: 201 });
      }),
    );
    const result = await projectsApi.inviteProjectMember(1, "new@example.com");
    expect(receivedBody).toEqual({ email: "new@example.com" });
    expect(result.status).toBe("pending");
  });

  it("listPendingInvitations passes pagination params", async () => {
    let receivedUrl = "";
    server.use(
      http.get(`${API_BASE}/projects/1/invitations`, ({ request }) => {
        receivedUrl = request.url;
        return HttpResponse.json([sampleInvitation]);
      }),
    );
    await projectsApi.listPendingInvitations(1, 5, 10);
    const url = new URL(receivedUrl);
    expect(url.searchParams.get("offset")).toBe("5");
    expect(url.searchParams.get("limit")).toBe("10");
  });

  it("revokeInvitation sends DELETE", async () => {
    let called = false;
    server.use(
      http.delete(`${API_BASE}/projects/1/invitations/5`, () => {
        called = true;
        return new HttpResponse(null, { status: 204 });
      }),
    );
    await projectsApi.revokeInvitation(1, 5);
    expect(called).toBe(true);
  });

  it("acceptInvitation POSTs with token param", async () => {
    let receivedUrl = "";
    server.use(
      http.post(`${API_BASE}/invitations/accept`, ({ request }) => {
        receivedUrl = request.url;
        return HttpResponse.json(sampleInvitation);
      }),
    );
    await projectsApi.acceptInvitation("abc123");
    const url = new URL(receivedUrl);
    expect(url.searchParams.get("token")).toBe("abc123");
  });

  // ---- Project Tags ----

  it("listProjectTags fetches tags", async () => {
    server.use(
      http.get(`${API_BASE}/projects/1/tags`, () => HttpResponse.json([sampleTag])),
    );
    const result = await projectsApi.listProjectTags(1);
    expect(result).toEqual([sampleTag]);
  });

  it("createProjectTag POSTs name", async () => {
    let receivedBody: unknown = null;
    server.use(
      http.post(`${API_BASE}/projects/1/tags`, async ({ request }) => {
        receivedBody = await request.json();
        return HttpResponse.json(sampleTag, { status: 201 });
      }),
    );
    await projectsApi.createProjectTag(1, "bug");
    expect(receivedBody).toEqual({ name: "bug" });
  });

  it("deleteProjectTag sends DELETE", async () => {
    let called = false;
    server.use(
      http.delete(`${API_BASE}/projects/1/tags/1`, () => {
        called = true;
        return new HttpResponse(null, { status: 204 });
      }),
    );
    await projectsApi.deleteProjectTag(1, 1);
    expect(called).toBe(true);
  });
});
