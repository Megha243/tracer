import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";

import { API_BASE, server } from "../test/server";
import * as issuesApi from "./issues";

const sampleIssue = {
  id: 1,
  title: "Test",
  description: null,
  status: "open",
  priority: "medium",
  assignee_id: null,
  created_by: "550e8400-e29b-41d4-a716-446655440000",
  created_at: "2026-04-24T00:00:00Z",
  updated_at: "2026-04-24T00:00:00Z",
  tags: [],
  comments: [],
};

describe("issuesApi", () => {
  it("listIssues sends filter params as query string", async () => {
    let receivedUrl = "";

    server.use(
      http.get(`${API_BASE}/issues`, ({ request }) => {
        receivedUrl = request.url;
        return HttpResponse.json([sampleIssue]);
      }),
    );

    const result = await issuesApi.listIssues({
      status: "open",
      priority: "high",
      q: "bug",
    });

    expect(result).toEqual([sampleIssue]);
    const url = new URL(receivedUrl);
    expect(url.searchParams.get("status")).toBe("open");
    expect(url.searchParams.get("priority")).toBe("high");
    expect(url.searchParams.get("q")).toBe("bug");
  });

  it("getIssue hits /issues/:id", async () => {
    server.use(
      http.get(`${API_BASE}/issues/1`, () => HttpResponse.json(sampleIssue)),
    );
    const result = await issuesApi.getIssue(1);
    expect(result.id).toBe(1);
  });

  it("createIssue POSTs the payload", async () => {
    let receivedBody: unknown = null;

    server.use(
      http.post(`${API_BASE}/issues`, async ({ request }) => {
        receivedBody = await request.json();
        return HttpResponse.json(sampleIssue);
      }),
    );

    await issuesApi.createIssue({ title: "Test", description: "desc", priority: "high", assignee_id: "00000000-0000-0000-0000-000000000001" });
    expect(receivedBody).toEqual({ title: "Test", description: "desc", priority: "high", assignee_id: "00000000-0000-0000-0000-000000000001" });
  });

  it("updateIssue PATCHes the given id", async () => {
    let hit = false;
    server.use(
      http.patch(`${API_BASE}/issues/1`, () => {
        hit = true;
        return HttpResponse.json(sampleIssue);
      }),
    );
    await issuesApi.updateIssue(1, { status: "closed" });
    expect(hit).toBe(true);
  });

  it("deleteIssue DELETEs the given id", async () => {
    let hit = false;
    server.use(
      http.delete(`${API_BASE}/issues/1`, () => {
        hit = true;
        return new HttpResponse(null, { status: 204 });
      }),
    );
    await issuesApi.deleteIssue(1);
    expect(hit).toBe(true);
  });
});
