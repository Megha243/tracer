import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";

import { API_BASE, server } from "../test/server";
import * as authApi from "./auth";
import { tokenStore } from "./tokenStore";

describe("authApi.login", () => {
  it("POSTs credentials and stores the access token", async () => {
    let receivedBody: unknown = null;

    server.use(
      http.post(`${API_BASE}/auth/login`, async ({ request }) => {
        receivedBody = await request.json();
        return HttpResponse.json({ access: "token-xyz" });
      }),
    );

    const token = await authApi.login({ username: "alice", password: "pw" });

    expect(receivedBody).toEqual({ username: "alice", password: "pw" });
    expect(token).toBe("token-xyz");
    expect(tokenStore.get()).toBe("token-xyz");
  });
});

describe("authApi.register", () => {
  it("POSTs the registration payload and returns the user", async () => {
    const user = {
      id: 1,
      email: "a@b.com",
      username: "alice",
      is_active: true,
      created_at: "2026-04-24T00:00:00Z",
    };

    server.use(
      http.post(`${API_BASE}/auth/register`, () => HttpResponse.json(user)),
    );

    const result = await authApi.register({
      email: "a@b.com",
      username: "alice",
      password: "pw",
    });

    expect(result).toEqual(user);
  });
});

describe("authApi.logout", () => {
  it("clears the token store", () => {
    tokenStore.set("some-token");
    authApi.logout();
    expect(tokenStore.get()).toBeNull();
  });
});
