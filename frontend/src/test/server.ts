import { http, HttpResponse } from "msw";
import { setupServer } from "msw/node";

export const API_BASE =
  import.meta.env.VITE_API_BASE_URL ??
  "http://localhost:8000/api/v1";

/**
 * Default handlers that return sensible empty/200 responses.
 * Individual tests override these by calling `server.use(...)`.
 */
const defaultHandlers = [
  http.get(`${API_BASE}/auth/me`, () =>
    HttpResponse.json({ id: "00000000-0000-0000-0000-000000000001", email: "test@example.com", username: "testuser", is_active: true, is_verified: true, role: "dev", created_at: new Date().toISOString() }),
  ),
  http.get(`${API_BASE}/issues`, () =>
    HttpResponse.json({ items: [], total: 0, offset: 0, limit: 50 }),
  ),
  http.get(`${API_BASE}/users`, () => HttpResponse.json([])),
  http.get(`${API_BASE}/projects`, () => HttpResponse.json([])),
];

export const server = setupServer(...defaultHandlers);
