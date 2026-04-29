import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";

import { API_BASE, server } from "../test/server";
import * as commentsApi from "./comments";

const sampleComment = {
  id: 1,
  body: "hello",
  issue_id: 1,
  author_id: "550e8400-e29b-41d4-a716-446655440000",
  created_at: "2026-04-24T00:00:00Z",
  updated_at: "2026-04-24T00:00:00Z",
};

describe("commentsApi", () => {
  it("listComments hits /issues/:id/comments", async () => {
    server.use(
      http.get(`${API_BASE}/issues/1/comments`, () =>
        HttpResponse.json([sampleComment]),
      ),
    );
    const result = await commentsApi.listComments(1);
    expect(result).toEqual([sampleComment]);
  });

  it("createComment POSTs body to /issues/:id/comments", async () => {
    let receivedBody: unknown = null;

    server.use(
      http.post(`${API_BASE}/issues/1/comments`, async ({ request }) => {
        receivedBody = await request.json();
        return HttpResponse.json(sampleComment);
      }),
    );

    await commentsApi.createComment(1, { body: "hello" });
    expect(receivedBody).toEqual({ body: "hello" });
  });
});
