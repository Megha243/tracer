# Demo Walkthrough: Tracer Issue Tracker

**Duration:** ~15-20 minutes  
**Prerequisites:** Demo data seeded (`scripts/seed.py`), two browser windows (one incognito for multi-user flow), DevTools ready.

---

## 1. Opening — Architecture Overview (2 min)

Start with the high-level architecture. Explain the stack briefly:

> "We built a full-stack issue tracker deployed on AWS with a fully async FastAPI backend, React 20 + TypeScript frontend, and a GitLab CI/CD pipeline."

**Show the live architecture:**

```
Browser → CloudFront → S3 (React SPA)
Browser → CloudFront → Elastic Beanstalk (Docker/FastAPI) → RDS PostgreSQL
```

**Key points to mention:**

- Fully async Python backend (FastAPI + async SQLAlchemy + asyncpg)
- React 20, TypeScript, Vite, React Query for server state
- GitLab CI with 4 stages: `lint → test → build → deploy`
- Redis for caching and rate limiting

---

## 2. Live Demo — User Flow (8-10 min)

### A. Registration & Auth Flow

1. Open the app at the CloudFront URL
2. **Register** a new account:
   - Show the **password strength meter** updating in real-time
   - Submit the form — point out server-side validation (try empty fields)
3. Mention: **"Email verification is required before login"** — the system sends a verification link via async SMTP
4. **Login** with demo credentials — explain what happens under the hood:
   - JWT access token (short-lived) + refresh token (long-lived)
   - **HttpOnly secure cookies** — not localStorage, so XSS can't steal tokens
   - **CSRF double-submit cookie** pattern for mutation protection
   - A non-httpOnly `logged_in` cookie as a **session hint** so the frontend avoids unnecessary 401s on page load

### B. Projects & Issue Management

1. **Create a project** — projects scope all issues, tags, and members
2. **Invite a team member** via the invitation system (show email invite or use second browser)
3. **Create an issue** — demonstrate:
   - Title, description, priority (low/medium/high/critical), status, assignee dropdown (only project members shown), tags (project-scoped, auto-created if new)
   - Try submitting with invalid data — show **server-side validation errors** rendered in the UI
4. **Kanban Board view** — drag an issue from "Open" to "In Progress":
   - > "This uses **optimistic updates** — the UI updates instantly, then syncs with the server. If the status transition is invalid, it rolls back automatically."
   - > "For large projects with 50+ issues per column, we use **react-window virtualization** — only visible cards are rendered in the DOM."
5. **Switch to List view** — demonstrate filters:
   - Filter by status, priority, assignee, tag
   - **Search by title** (`q` parameter — debounced)
   - Sort by any column (created_at, priority, status, title) + ascending/descending
   - Pagination with page size control
   - Show the **stats row** summarizing filtered results
6. **Issue Detail page** — add a comment, then reply to it (threaded via `parent_id`)
7. **Delete an issue** — show the confirmation dialog (ConfirmDialog component)

### C. Additional Features (quick hits)

- **Dark mode toggle** — flip it in the sidebar, show it persists across sessions
- **Pin/unpin projects** — pinned projects sort to the top of the project list
- **Profile page** — change username, change password (mention: this revokes ALL other sessions server-side)
- **Project settings tab** — manage project-scoped tags, remove members, edit project details

---

## 3. Technical Deep Dive — Interesting Decisions (5-7 min)

### Performance & Caching

| Feature | Detail |
|---------|--------|
| **Redis response caching** | Issue list queries are cached for 30s. On any write operation, pattern-based cache invalidation ensures stale data is never served. |
| **react-window virtualization** | Kanban columns with >20 cards only render visible items. DOM node count stays constant regardless of issue count. |
| **Diff-based PATCH** | On issue edit, the frontend computes a diff and only sends changed fields — not the entire object. |
| **React Query stale-while-revalidate** | 30s stale time means repeated navigations are instant from cache, with background refetch. |
| **Optimistic mutations** | Drag-and-drop updates the UI immediately. Rollback happens automatically on server rejection. |

**Show in DevTools:**
- Network tab during drag-and-drop → single PATCH request, UI already updated
- React DevTools → component count stays stable during kanban scroll (virtualization)

### Security (beyond the basics)

| Feature | Why It Matters |
|---------|---------------|
| **Refresh token rotation** | Every refresh issues a new pair and **revokes the old one**. A stolen token is single-use — replay is impossible. |
| **Token hash storage** | SHA-256 hashes stored in DB, not raw JWTs. A database leak doesn't compromise active sessions. |
| **Rate limiting** | Login: 5/min, Register: 10/hr, Refresh: 20/min. Hybrid key function uses user ID (from JWT) or falls back to IP. Redis-backed in prod, in-memory fallback for dev. |
| **CSRF protection** | Double-submit cookie pattern. Token exposed via `X-CSRF-Token` response header for SPA consumption. Auth endpoints are exempt (stateless). |
| **Constant-time comparison** | bcrypt handles password verification — no timing side-channel attacks. |
| **Type-enforced tokens** | Access and refresh tokens carry a `type` claim. Cross-use (refresh token as access) is rejected server-side. |

**Show in DevTools:**
- Application → Cookies → show `HttpOnly` flag, `Secure` flag, `SameSite=Lax`, the `logged_in` hint cookie, and the CSRF cookie.

### Architecture Decisions

| Decision | Rationale |
|----------|-----------|
| **Fully async end-to-end** | Route handlers → services → repositories → SQLAlchemy async sessions → asyncpg. Zero thread-pool blocking. Single event loop handles all I/O. |
| **Repository pattern** | Separates data access from business logic. Services own authorization + validation + caching. Repositories are pure data access — easily testable in isolation. |
| **Status transition validation** | Backend enforces valid status changes. Invalid transitions return structured error messages the frontend renders inline. |
| **Service layer owns permissions** | Not buried in route handlers. Every service method checks: Is the user the creator? Assignee? Project member? Owner? Consistent and auditable. |
| **Pydantic v2 schemas** | Runtime validation with `model_validator` for computed fields (e.g., `creator_name`, `assignee_name` resolved from relationships). |

### Frontend Architecture

| Pattern | Implementation |
|---------|---------------|
| **Centralized query keys** | `queryKeys` factory in `hooks/queryClient.ts` — all cache invalidation is predictable. No magic strings scattered across components. |
| **Singleton refresh promise** | Axios interceptor: if 3 requests fail with 401 simultaneously, only **one** refresh call fires. Others await the same promise. Prevents token rotation race conditions. |
| **Auth state machine** | Three states: `loading` → `authenticated` / `anonymous`. No flickering between states on page load. |
| **Error boundary** | Root-level catch for render crashes — shows fallback UI instead of white screen. |
| **Toast notification system** | Custom context-based toast with auto-dismiss. Used for success confirmations and error feedback. |

### CI/CD Pipeline

Show `.gitlab-ci.yml` briefly:

```
lint  → frontend-lint (ESLint) + backend-lint (ruff)
test  → frontend-test (Vitest) + backend-test (pytest, SQLite in-memory)
build → frontend-build (Vite → dist artifact) + backend-build-image (Kaniko → DockerHub)
deploy → manual gate → EB (backend) + S3/CloudFront invalidation (frontend)
```

**Highlight:**
- **Change-scoped triggers**: frontend changes only run frontend jobs (and vice versa)
- **Kaniko** for rootless, daemonless Docker builds inside CI
- **Manual approval** gate on deploy — no accidental production pushes
- Deploys post commit comments via GitLab API for traceability

---

## 4. Code Walkthrough (2-3 min, optional)

If time allows, briefly open these files:

| File | What to Show |
|------|--------------|
| `backend/app/services/issues.py` | Permission checks + Redis cache invalidation on mutations |
| `backend/app/core/security.py` | Token creation with type claims + SHA-256 hash storage |
| `frontend/src/hooks/useProjectQueries.ts` | Optimistic update pattern with rollback |
| `frontend/src/api/client.ts` | Axios interceptor — singleton refresh + CSRF header injection |
| `backend/tests/test_cross_resource_flow.py` | Full integration test: register → create project → create issue → comment → filter |

---

## 5. Closing — By the Numbers (1 min)

| Metric | Value |
|--------|-------|
| Backend test files | 18 |
| Alembic migrations | 11 |
| Team standards documents | 15 |
| API endpoints | 30+ |
| Frontend pages | 16 |
| React Query hooks | 15+ (with optimistic mutations) |

**Beyond MVP scope (bonus features):**
- Project management with member roles and invitations
- Email verification and password reset flows
- Kanban board with drag-and-drop
- Nested/threaded comments
- Dark mode with persistence
- Redis caching with pattern-based invalidation
- Rate limiting (per-endpoint, hybrid key)
- Virtualized lists for performance at scale
- Comprehensive CI/CD with Docker + AWS deployment

---

## Demo Tips

| Tip | Why |
|-----|-----|
| Pre-seed demo data (`python scripts/seed.py`) | Avoids awkward empty states, shows filtering in action |
| Keep a second browser (incognito) open | Shows multi-user flow: invite → accept → assign issues |
| Have Swagger UI (`/docs`) in a tab | Quick way to show the full API surface (30+ endpoints) |
| Open DevTools Network tab during drag-and-drop | Visualizes optimistic update + single PATCH call |
| Open DevTools Application → Cookies during login | Shows HttpOnly cookies, CSRF token, `logged_in` hint |
| Have a terminal with `docker-compose logs -f` | Shows structured JSON logging with request IDs (if demoing locally) |

---

## Backup: Common Questions & Answers

**Q: Why FastAPI instead of Django/DRF?**  
A: Team decision for fully async performance, native Pydantic validation, and lighter footprint. Documented in our Architecture Decision Records (`docs/ARD.md`).

**Q: Why GitLab CI instead of GitHub Actions?**  
A: Our repository lives on GitLab. The pipeline covers the same stages (lint, test, build, deploy with manual approval) as specified.

**Q: How do you handle concurrent token refresh?**  
A: Singleton promise pattern in the Axios interceptor. Multiple 401s trigger one refresh call; all waiting requests retry with the new token.

**Q: What happens if the Redis cache goes down?**  
A: Graceful degradation. Cache operations are wrapped in try/catch — on failure, requests bypass cache and hit the database directly. Rate limiting falls back to in-memory storage.

**Q: How do you prevent stale cache after writes?**  
A: Pattern-based invalidation. When an issue is created/updated/deleted, all cached keys matching that project's issue list pattern are evicted.
