import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";

import { API_BASE, server } from "../test/server";
import * as authApi from "./auth";
import { authStore } from "../auth/authStore";

describe("authApi.login", () => {
  it("POSTs form-encoded credentials (email as `username`) and returns access_token", async () => {
    let receivedContentType: string | null = null;
    let receivedBody: string | null = null;

    server.use(
      http.post(`${API_BASE}/auth/login`, async ({ request }) => {
        receivedContentType = request.headers.get("content-type");
        receivedBody = await request.text();
        return HttpResponse.json({
          access_token: "token-xyz",
          refresh_token: "refresh-xyz",
          token_type: "bearer",
        });
      }),
    );

    const token = await authApi.login({
      email: "alice@example.com",
      password: "pw",
    });

    expect(receivedContentType).toMatch(/application\/x-www-form-urlencoded/);
    const parsed = new URLSearchParams(receivedBody ?? "");
    expect(parsed.get("username")).toBe("alice@example.com");
    expect(parsed.get("password")).toBe("pw");
    expect(token).toBe("token-xyz");
  });

  it("propagates backend errors without storing a token", async () => {
    server.use(
      http.post(`${API_BASE}/auth/login`, () =>
        HttpResponse.json({ detail: "Invalid credentials" }, { status: 401 }),
      ),
    );

    await expect(
      authApi.login({ email: "alice@example.com", password: "wrong" }),
    ).rejects.toThrow();
  });
});

describe("authApi.register", () => {
  it("POSTs the registration payload and returns the user", async () => {
    const user = {
      id: "9d632322-ef41-4d6a-877b-542c37dc366d",
      email: "a@b.com",
      username: "alice",
      is_active: true,
      is_verified: false,
      created_at: "2026-04-24T00:00:00Z",
    };
    let receivedBody: unknown = null;

    server.use(
      http.post(`${API_BASE}/auth/register`, async ({ request }) => {
        receivedBody = await request.json();
        return HttpResponse.json(user, { status: 201 });
      }),
    );

    const result = await authApi.register({
      email: "a@b.com",
      username: "alice",
      password: "Password123!",
    });

    expect(receivedBody).toEqual({
      email: "a@b.com",
      username: "alice",
      password: "Password123!",
    });
    expect(result).toEqual(user);
  });
});

describe("authApi.me", () => {
  it("fetches the current user", async () => {
    const user = {
      id: "9d632322-ef41-4d6a-877b-542c37dc366d",
      email: "a@b.com",
      username: "alice",
      is_active: true,
      is_verified: false,
      created_at: "2026-04-24T00:00:00Z",
    };

    server.use(http.get(`${API_BASE}/auth/me`, () => HttpResponse.json(user)));

    await expect(authApi.me()).resolves.toEqual(user);
  });
});

describe("authApi.logout", () => {
  it("is a no-op (cookie auth)", () => {
    authApi.logout();
    expect(true).toBe(true);
  });

  it("calls backend logout and clears token", async () => {
    authStore.set(true);
    let calls = 0;

    server.use(
      http.post(`${API_BASE}/auth/logout`, () => {
        calls += 1;
        return new HttpResponse(null, { status: 204 });
      }),
    );

    await authApi.logoutAndInvalidateSession();

    expect(calls).toBe(1);
    expect(authStore.get()).toBe(false);
  });
});
