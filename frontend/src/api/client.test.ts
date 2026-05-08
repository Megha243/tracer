import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";

import { API_BASE, server } from "../test/server";
import { api } from "./client";

describe("api client — request interceptor", () => {
  it("does not attach Authorization header (cookie auth)", async () => {
    let receivedAuth: string | null = "present-by-default";

    server.use(
      http.get(`${API_BASE}/issues`, ({ request }) => {
        receivedAuth = request.headers.get("authorization");
        return HttpResponse.json([]);
      }),
    );

    await api.get("/issues");
    expect(receivedAuth).toBeNull();
  });
});

describe("api client — 401 auto-refresh", () => {
  it("refreshes and retries the original request on 401", async () => {
    let issueCalls = 0;
    let refreshCalls = 0;
    let authed = false;

    server.use(
      http.get(`${API_BASE}/issues/1`, ({ request }) => {
        issueCalls += 1;
        const auth = request.headers.get("authorization");
        if (auth === null && authed) {
          return HttpResponse.json({ id: 1, title: "ok" });
        }
        return new HttpResponse(null, { status: 401 });
      }),
      http.post(`${API_BASE}/auth/refresh`, () => {
        refreshCalls += 1;
        authed = true;
        return HttpResponse.json({
          access_token: "fresh",
          refresh_token: "fresh-r",
          token_type: "bearer",
        });
      }),
    );

    const { data } = await api.get("/issues/1");
    expect(data).toEqual({ id: 1, title: "ok" });
    expect(issueCalls).toBe(2);
    expect(refreshCalls).toBe(1);
  });

  it("shares a single refresh across concurrent 401s", async () => {
    let refreshCalls = 0;
    let authed = false;

    server.use(
      http.get(`${API_BASE}/issues`, ({ request }) => {
        const auth = request.headers.get("authorization");
        if (auth === null && authed) return HttpResponse.json([]);
        return new HttpResponse(null, { status: 401 });
      }),
      http.get(`${API_BASE}/issues/1`, ({ request }) => {
        const auth = request.headers.get("authorization");
        if (auth === null && authed) return HttpResponse.json({ id: 1 });
        return new HttpResponse(null, { status: 401 });
      }),
      http.post(`${API_BASE}/auth/refresh`, () => {
        refreshCalls += 1;
        authed = true;
        return HttpResponse.json({
          access_token: "fresh",
          refresh_token: "fresh-r",
          token_type: "bearer",
        });
      }),
    );

    await Promise.all([api.get("/issues"), api.get("/issues/1")]);
    expect(refreshCalls).toBe(1);
  });

  it("clears token when refresh fails", async () => {
    server.use(
      http.get(`${API_BASE}/issues`, () => new HttpResponse(null, { status: 401 })),
      http.post(`${API_BASE}/auth/refresh`, () => new HttpResponse(null, { status: 401 })),
    );

    await expect(api.get("/issues")).rejects.toThrow();
  });

  it("does not refresh auth/me when there is no session", async () => {
    let refreshCalls = 0;

    server.use(
      http.get(`${API_BASE}/auth/me`, () => new HttpResponse(null, { status: 401 })),
      http.post(`${API_BASE}/auth/refresh`, () => {
        refreshCalls += 1;
        return new HttpResponse(null, { status: 401 });
      }),
    );

    await expect(api.get("/auth/me", { skipAuthRefresh: true })).rejects.toThrow();
    expect(refreshCalls).toBe(0);
  });
});
