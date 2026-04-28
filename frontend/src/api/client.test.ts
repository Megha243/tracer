import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";

import { API_BASE, server } from "../test/server";
import { api } from "./client";
import { tokenStore } from "./tokenStore";

describe("api client — request interceptor", () => {
  it("attaches Authorization header when a token is set", async () => {
    tokenStore.set("my-token");
    let receivedAuth: string | null = null;

    server.use(
      http.get(`${API_BASE}/issues`, ({ request }) => {
        receivedAuth = request.headers.get("authorization");
        return HttpResponse.json([]);
      }),
    );

    await api.get("/issues");
    expect(receivedAuth).toBe("Bearer my-token");
  });

  it("omits Authorization when no token is set", async () => {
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
    tokenStore.set("expired");
    let issueCalls = 0;
    let refreshCalls = 0;

    server.use(
      http.get(`${API_BASE}/issues/1`, ({ request }) => {
        issueCalls += 1;
        const auth = request.headers.get("authorization");
        if (auth === "Bearer fresh") {
          return HttpResponse.json({ id: 1, title: "ok" });
        }
        return new HttpResponse(null, { status: 401 });
      }),
      http.post(`${API_BASE}/auth/refresh`, () => {
        refreshCalls += 1;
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
    expect(tokenStore.get()).toBe("fresh");
  });

  it("shares a single refresh across concurrent 401s", async () => {
    tokenStore.set("expired");
    let refreshCalls = 0;

    server.use(
      http.get(`${API_BASE}/issues`, ({ request }) => {
        const auth = request.headers.get("authorization");
        if (auth === "Bearer fresh") return HttpResponse.json([]);
        return new HttpResponse(null, { status: 401 });
      }),
      http.get(`${API_BASE}/issues/1`, ({ request }) => {
        const auth = request.headers.get("authorization");
        if (auth === "Bearer fresh") return HttpResponse.json({ id: 1 });
        return new HttpResponse(null, { status: 401 });
      }),
      http.post(`${API_BASE}/auth/refresh`, () => {
        refreshCalls += 1;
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
    tokenStore.set("expired");
    const originalWindow = globalThis.window;
    // Stub window.location so the redirect branch doesn't throw
    Object.defineProperty(globalThis, "window", {
      value: { location: { replace: () => {} } },
      configurable: true,
    });

    server.use(
      http.get(`${API_BASE}/issues`, () => new HttpResponse(null, { status: 401 })),
      http.post(`${API_BASE}/auth/refresh`, () => new HttpResponse(null, { status: 401 })),
    );

    await expect(api.get("/issues")).rejects.toThrow();
    expect(tokenStore.get()).toBeNull();

    if (originalWindow === undefined) {
      Object.defineProperty(globalThis, "window", {
        value: undefined,
        configurable: true,
      });
    }
  });

  it("does not attempt refresh after explicit logout clears token", async () => {
    // If the token is cleared, requests should not carry Authorization and
    // we should not call /auth/refresh automatically.
    tokenStore.clear();
    let refreshCalls = 0;
    let receivedAuth: string | null = "present";

    server.use(
      http.get(`${API_BASE}/issues`, ({ request }) => {
        receivedAuth = request.headers.get("authorization");
        return new HttpResponse(null, { status: 401 });
      }),
      http.post(`${API_BASE}/auth/refresh`, () => {
        refreshCalls += 1;
        return new HttpResponse(null, { status: 401 });
      }),
    );

    await expect(api.get("/issues")).rejects.toThrow();
    expect(receivedAuth).toBeNull();
    expect(refreshCalls).toBe(0);
  });
});
