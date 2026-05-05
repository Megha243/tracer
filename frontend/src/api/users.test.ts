import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";

import { API_BASE, server } from "../test/server";
import * as usersApi from "./users";

const sampleUser = {
  id: "00000000-0000-0000-0000-000000000001",
  email: "alice@example.com",
  username: "alice",
  is_active: true,
  is_verified: true,
  role: "dev",
  created_at: "2026-05-05T00:00:00Z",
};

describe("usersApi", () => {
  it("listUsers returns array of users", async () => {
    server.use(
      http.get(`${API_BASE}/users`, () => HttpResponse.json([sampleUser])),
    );
    const result = await usersApi.listUsers();
    expect(result).toEqual([sampleUser]);
  });

  it("getMe returns current user", async () => {
    server.use(
      http.get(`${API_BASE}/users/me`, () => HttpResponse.json(sampleUser)),
    );
    const result = await usersApi.getMe();
    expect(result.email).toBe("alice@example.com");
  });

  it("updateProfile sends PATCH with username", async () => {
    let receivedBody: unknown = null;
    server.use(
      http.patch(`${API_BASE}/users/me`, async ({ request }) => {
        receivedBody = await request.json();
        return HttpResponse.json({ ...sampleUser, username: "alice_new" });
      }),
    );
    const result = await usersApi.updateProfile({ username: "alice_new" });
    expect(receivedBody).toEqual({ username: "alice_new" });
    expect(result.username).toBe("alice_new");
  });

  it("changePassword sends POST with passwords", async () => {
    let receivedBody: unknown = null;
    server.use(
      http.post(`${API_BASE}/users/me/change-password`, async ({ request }) => {
        receivedBody = await request.json();
        return new HttpResponse(null, { status: 204 });
      }),
    );
    await usersApi.changePassword({
      current_password: "OldPass1!",
      new_password: "NewPass2@",
    });
    expect(receivedBody).toEqual({
      current_password: "OldPass1!",
      new_password: "NewPass2@",
    });
  });

  it("updateProfile propagates errors", async () => {
    server.use(
      http.patch(`${API_BASE}/users/me`, () =>
        HttpResponse.json({ detail: "Username taken" }, { status: 409 }),
      ),
    );
    await expect(usersApi.updateProfile({ username: "taken" })).rejects.toThrow();
  });

  it("changePassword propagates errors", async () => {
    server.use(
      http.post(`${API_BASE}/users/me/change-password`, () =>
        HttpResponse.json({ detail: "Wrong password" }, { status: 400 }),
      ),
    );
    await expect(
      usersApi.changePassword({ current_password: "wrong", new_password: "NewPass1!" }),
    ).rejects.toThrow();
  });
});
