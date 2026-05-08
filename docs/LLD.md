# Low-Level Design — Tracer Issue Tracker

| Field | Value |
|-------|-------|
| **Document ID** | LLD-001 |
| **Version** | 1.0 |
| **Author(s)** | Tracer Team |
| **Date** | 2026-05-05 |
| **Status** | Accepted |
| **Audience** | Developers implementing and maintaining the system |

---

## Scope

This document covers the detailed design of all backend modules (API, services, repositories, models) and the frontend architecture (components, state management, API integration). It provides implementation-level detail for the Tracer issue tracker.

---

## Module Breakdown

### Backend Architecture

```
backend/
├── app/
│   ├── main.py              # FastAPI app factory, middleware stack, exception handlers
│   ├── api/v1/              # Route handlers (thin controllers)
│   │   ├── auth.py          # Authentication endpoints
│   │   ├── issues.py        # Issue CRUD endpoints
│   │   ├── comments.py      # Comment endpoints
│   │   ├── users.py         # User profile endpoints
│   │   ├── projects.py      # Project + member + tag endpoints
│   │   └── invitations.py   # Invitation endpoints
│   ├── core/                # Cross-cutting infrastructure
│   │   ├── config.py        # Pydantic Settings (env loading)
│   │   ├── database.py      # Async SQLAlchemy engine + session
│   │   ├── security.py      # JWT creation/decode, bcrypt, cookies
│   │   ├── deps.py          # FastAPI dependencies (get_current_user, require_role)
│   │   ├── rate_limit.py    # slowapi limiter configuration
│   │   ├── cache.py         # Redis cache get/set/invalidate
│   │   ├── csrf.py          # Double-submit cookie CSRF middleware
│   │   └── logging.py       # Structured logging + request-ID middleware
│   ├── models/              # SQLAlchemy ORM models
│   ├── schemas/             # Pydantic request/response schemas
│   ├── repositories/        # Data access layer (one per aggregate)
│   └── services/            # Business logic layer
├── alembic/                 # Database migrations
├── tests/                   # pytest test suite
├── Dockerfile               # Multi-stage production image
└── requirements.txt         # Python dependencies
```

### Frontend Architecture

```
frontend/src/
├── main.tsx                 # App entry point
├── App.tsx                  # Root component with providers
├── routes/AppRoutes.tsx     # Route definitions (lazy-loaded)
├── api/                     # Axios-based API client layer
│   ├── client.ts            # Axios instance + interceptors
│   ├── auth.ts              # Auth API functions
│   ├── issues.ts            # Issue API functions
│   ├── comments.ts          # Comment API functions
│   ├── projects.ts          # Project API functions
│   └── users.ts             # User API functions
├── auth/                    # Authentication state management
│   ├── AuthProvider.tsx     # Context provider + session bootstrap
│   ├── authStore.ts         # Reactive in-memory store
│   └── RequireAuth.tsx      # Route guard component
├── hooks/                   # React Query hooks
│   ├── useDataQueries.ts    # Issue/comment/user queries + mutations
│   └── useProjectQueries.ts # Project queries + optimistic mutations
├── components/              # Reusable UI components
│   ├── Header.tsx           # App header with user menu
│   ├── SideNav.tsx          # Left navigation
│   ├── TagInput.tsx         # Tag input with chips
│   ├── TagSelector.tsx      # Project tag selector
│   ├── toast/               # Toast notification system
│   └── projects/            # Project-specific components
│       ├── ProjectBoard.tsx  # Kanban board
│       ├── IssueDrawer.tsx   # Issue create/edit drawer
│       └── IssueComments.tsx # Comment thread
├── pages/                   # Route-level page components
└── types/                   # TypeScript interfaces
```

---

## Data Models

### Entity-Relationship Diagram

```mermaid
erDiagram
    USERS ||--o{ REFRESH_TOKENS : "has"
    USERS ||--o{ EMAIL_TOKENS : "has"
    USERS ||--o{ ISSUES : "creates"
    USERS ||--o{ ISSUES : "assigned_to"
    USERS ||--o{ COMMENTS : "writes"
    USERS ||--o{ PROJECTS : "creates"
    USERS ||--o{ PROJECT_MEMBERS : "belongs_to"
    USERS ||--o{ PINNED_PROJECTS : "pins"
    USERS ||--o{ PROJECT_INVITATIONS : "invites"
    USERS ||--o{ PROJECT_INVITATIONS : "invited_as"

    PROJECTS ||--o{ PROJECT_MEMBERS : "has"
    PROJECTS ||--o{ ISSUES : "contains"
    PROJECTS ||--o{ PROJECT_TAGS : "defines"
    PROJECTS ||--o{ PINNED_PROJECTS : "pinned_by"
    PROJECTS ||--o{ PROJECT_INVITATIONS : "has"

    ISSUES ||--o{ TAGS : "has"
    ISSUES ||--o{ COMMENTS : "has"

    COMMENTS ||--o{ COMMENTS : "replies_to"
```

### Database Schema

#### `users`

| Column | Type | Constraints |
|--------|------|-------------|
| `id` | CHAR(36) / UUID | PK, default uuid4 |
| `email` | VARCHAR(255) | UNIQUE, NOT NULL, indexed |
| `username` | VARCHAR(50) | UNIQUE, NOT NULL, indexed |
| `hashed_password` | VARCHAR(255) | NOT NULL |
| `is_active` | BOOLEAN | NOT NULL, default TRUE |
| `is_verified` | BOOLEAN | NOT NULL, default FALSE |
| `role` | VARCHAR(20) | NOT NULL, default "dev" |
| `created_at` | TIMESTAMPTZ | NOT NULL, auto-set |
| `updated_at` | TIMESTAMPTZ | NOT NULL, auto-updated |

#### `projects`

| Column | Type | Constraints |
|--------|------|-------------|
| `id` | INTEGER | PK, auto-increment |
| `title` | VARCHAR(200) | NOT NULL |
| `description` | TEXT | nullable |
| `created_by` | CHAR(36) FK→users.id | NOT NULL, ON DELETE RESTRICT |
| `created_at` | TIMESTAMPTZ | NOT NULL |
| `updated_at` | TIMESTAMPTZ | NOT NULL |

#### `project_members`

| Column | Type | Constraints |
|--------|------|-------------|
| `id` | INTEGER | PK |
| `project_id` | INTEGER FK→projects.id | ON DELETE CASCADE |
| `user_id` | CHAR(36) FK→users.id | ON DELETE CASCADE |
| `added_at` | TIMESTAMPTZ | NOT NULL |
| | | UNIQUE(project_id, user_id) |

#### `pinned_projects`

| Column | Type | Constraints |
|--------|------|-------------|
| `id` | INTEGER | PK |
| `user_id` | CHAR(36) FK→users.id | ON DELETE CASCADE |
| `project_id` | INTEGER FK→projects.id | ON DELETE CASCADE |
| `pinned_at` | TIMESTAMPTZ | NOT NULL |
| | | UNIQUE(user_id, project_id) |

#### `issues`

| Column | Type | Constraints |
|--------|------|-------------|
| `id` | INTEGER | PK, auto-increment |
| `title` | VARCHAR(200) | NOT NULL |
| `description` | TEXT | nullable |
| `status` | VARCHAR(20) | NOT NULL, default "open", indexed |
| `priority` | VARCHAR(20) | NOT NULL, default "medium", indexed |
| `assignee_id` | CHAR(36) FK→users.id | nullable, ON DELETE SET NULL, indexed |
| `created_by` | CHAR(36) FK→users.id | NOT NULL, ON DELETE RESTRICT, indexed |
| `project_id` | INTEGER FK→projects.id | NOT NULL, ON DELETE CASCADE, indexed |
| `created_at` | TIMESTAMPTZ | NOT NULL |
| `updated_at` | TIMESTAMPTZ | NOT NULL |

**Status Values**: `open`, `in_progress`, `closed`
**Priority Values**: `low`, `medium`, `high`, `critical`

#### `tags` (per-issue)

| Column | Type | Constraints |
|--------|------|-------------|
| `id` | INTEGER | PK |
| `name` | VARCHAR(50) | NOT NULL, indexed |
| `issue_id` | INTEGER FK→issues.id | ON DELETE CASCADE |

#### `project_tags` (per-project definitions)

| Column | Type | Constraints |
|--------|------|-------------|
| `id` | INTEGER | PK |
| `project_id` | INTEGER FK→projects.id | ON DELETE CASCADE |
| `name` | VARCHAR(50) | NOT NULL |
| | | UNIQUE(project_id, name) |

#### `comments`

| Column | Type | Constraints |
|--------|------|-------------|
| `id` | INTEGER | PK |
| `body` | TEXT | NOT NULL |
| `issue_id` | INTEGER FK→issues.id | ON DELETE CASCADE, indexed |
| `author_id` | CHAR(36) FK→users.id | ON DELETE SET NULL |
| `parent_id` | INTEGER FK→comments.id | ON DELETE CASCADE, nullable |
| `created_at` | TIMESTAMPTZ | NOT NULL |
| `updated_at` | TIMESTAMPTZ | NOT NULL |

#### `refresh_tokens`

| Column | Type | Constraints |
|--------|------|-------------|
| `id` | CHAR(36) | PK |
| `user_id` | CHAR(36) FK→users.id | ON DELETE CASCADE, indexed |
| `token_hash` | VARCHAR(128) | UNIQUE, indexed (SHA-256) |
| `expires_at` | TIMESTAMPTZ | NOT NULL |
| `revoked` | BOOLEAN | NOT NULL, default FALSE |
| `created_at` | TIMESTAMPTZ | NOT NULL |
| `updated_at` | TIMESTAMPTZ | NOT NULL |

#### `email_tokens`

| Column | Type | Constraints |
|--------|------|-------------|
| `id` | INTEGER | PK |
| `user_id` | CHAR(36) FK→users.id | ON DELETE CASCADE |
| `token_hash` | VARCHAR(128) | UNIQUE, indexed |
| `token_type` | VARCHAR(32) | NOT NULL ("verify_email" / "reset_password") |
| `expires_at` | TIMESTAMPTZ | NOT NULL |
| `used` | BOOLEAN | NOT NULL, default FALSE |
| `created_at` | TIMESTAMPTZ | NOT NULL |

#### `project_invitations`

| Column | Type | Constraints |
|--------|------|-------------|
| `id` | INTEGER | PK |
| `token` | VARCHAR(64) | UNIQUE, indexed |
| `project_id` | INTEGER FK→projects.id | ON DELETE CASCADE |
| `invitee_email` | VARCHAR(255) | NOT NULL |
| `invitee_id` | CHAR(36) FK→users.id | ON DELETE SET NULL |
| `invited_by` | CHAR(36) FK→users.id | ON DELETE CASCADE |
| `status` | VARCHAR(20) | NOT NULL, default "pending" |
| `created_at` | TIMESTAMPTZ | NOT NULL |
| `resolved_at` | TIMESTAMPTZ | nullable |

---

## API Contracts

### Authentication

#### POST `/api/v1/auth/register`

```json
// Request
{
  "email": "user@example.com",
  "username": "john_doe",
  "password": "SecureP@ss1"
}

// Response 201
{
  "id": "uuid",
  "email": "user@example.com",
  "username": "john_doe",
  "is_active": true,
  "is_verified": false,
  "role": "dev",
  "created_at": "2026-05-05T10:00:00Z"
}

// Error 409
{ "detail": "Email already registered" }
```

#### POST `/api/v1/auth/login`

```json
// Request
{
  "email": "user@example.com",
  "password": "SecureP@ss1"
}

// Response 200 (body is empty; tokens set via Set-Cookie headers)
// Set-Cookie: access_token=<jwt>; HttpOnly; Secure; SameSite=Lax; Path=/
// Set-Cookie: refresh_token=<jwt>; HttpOnly; Secure; SameSite=Lax; Path=/api/v1/auth
// Set-Cookie: csrf_token=<random>; SameSite=Lax; Path=/
// Set-Cookie: logged_in=1; SameSite=Lax; Path=/

// Error 401
{ "detail": "Invalid credentials" }
// Error 403
{ "detail": "Email not verified" }
```

#### POST `/api/v1/auth/refresh`

```
// No body required — refresh_token read from cookie
// Response: rotates all cookies (same as login)
// Error 401: { "detail": "Invalid or expired refresh token" }
```

### Issues

#### GET `/api/v1/issues`

**Query Parameters:**

| Param | Type | Description |
|-------|------|-------------|
| `status` | string | Filter by status |
| `priority` | string | Filter by priority |
| `assignee` | string (UUID) | Filter by assignee_id |
| `project_id` | int | Filter by project |
| `q` | string | Search title and tag names (ILIKE) |
| `tag` | string | Filter by exact tag name |
| `sort_by` | string | Column to sort (title, priority, status, created_at, updated_at) |
| `sort_order` | string | `asc` or `desc` (default: desc) |
| `offset` | int | Pagination offset (default: 0) |
| `limit` | int | Page size (default: 50, max: 100) |

```json
// Response 200
{
  "items": [
    {
      "id": 1,
      "title": "Fix login bug",
      "description": "Login fails on Safari",
      "status": "open",
      "priority": "high",
      "assignee_id": "uuid",
      "assignee_name": "jane_doe",
      "created_by": "uuid",
      "creator_name": "john_doe",
      "project_id": 1,
      "tags": [{ "id": 1, "name": "bug", "issue_id": 1 }],
      "created_at": "2026-05-05T10:00:00Z",
      "updated_at": "2026-05-05T10:00:00Z"
    }
  ],
  "total": 42,
  "offset": 0,
  "limit": 50
}
```

#### POST `/api/v1/issues`

```json
// Request
{
  "title": "Fix login bug",
  "description": "Login fails on Safari",
  "status": "open",
  "priority": "high",
  "assignee_id": "uuid",
  "project_id": 1,
  "tags": ["bug", "frontend"]
}

// Response 201 — full IssueRead object
```

#### PATCH `/api/v1/issues/{issue_id}`

```json
// Request (all fields optional)
{
  "title": "Updated title",
  "status": "in_progress",
  "tags": ["bug", "backend"]
}

// Response 200 — full IssueRead object
// Error 400: { "detail": "Invalid status transition from 'closed' to 'in_progress'" }
// Error 403: { "detail": "Not authorized" }
```

**Status Transition Rules:**

| From | Allowed To |
|------|-----------|
| `open` | `in_progress`, `closed` |
| `in_progress` | `open`, `closed` |
| `closed` | `open`, `in_progress` |

### Comments

#### POST `/api/v1/issues/{issue_id}/comments`

```json
// Request
{
  "body": "I can reproduce this on Safari 17.",
  "parent_id": null
}

// Response 201
{
  "id": 5,
  "body": "I can reproduce this on Safari 17.",
  "issue_id": 1,
  "author_id": "uuid",
  "author_name": "jane_doe",
  "parent_id": null,
  "created_at": "2026-05-05T11:00:00Z",
  "updated_at": "2026-05-05T11:00:00Z"
}
```

### Projects

#### POST `/api/v1/projects`

```json
// Request
{
  "title": "Customer Portal",
  "description": "Self-service portal for end users",
  "member_emails": ["jane@example.com", "bob@example.com"]
}

// Response 201 — full ProjectRead object with members, issue_count, is_pinned
```

#### POST `/api/v1/projects/{project_id}/invitations`

```json
// Request
{ "email": "newmember@example.com" }

// Response 201
{
  "id": 1,
  "project_id": 1,
  "invitee_email": "newmember@example.com",
  "inviter_name": "john_doe",
  "project_title": "Customer Portal",
  "token": "abc123...",
  "status": "pending",
  "created_at": "2026-05-05T10:00:00Z"
}
```

---

## Sequence Diagrams

### User Registration + Email Verification

```mermaid
sequenceDiagram
    participant B as Browser
    participant A as API
    participant D as Database
    participant E as SMTP

    B->>A: POST /auth/register {email, username, password}
    A->>A: Validate schema (email format, password complexity)
    A->>D: Check email + username uniqueness
    D-->>A: No conflicts
    A->>A: Hash password (bcrypt, cost=12)
    A->>D: INSERT user (is_verified=false)
    A->>A: Generate verification token (secrets.token_urlsafe)
    A->>D: INSERT email_token (hash, type=verify_email, expires=24h)
    A->>E: Send verification email with link
    A-->>B: 201 UserRead

    Note over B: User clicks email link

    B->>A: POST /auth/verify-email {token}
    A->>D: Lookup email_token by hash (valid, not expired, not used)
    D-->>A: Token record
    A->>D: UPDATE user SET is_verified=true
    A->>D: Mark token as used
    A->>A: Generate access + refresh tokens
    A->>D: Store refresh token hash
    A-->>B: 200 + Set-Cookie (auto-login)
```

### Issue Update with Status Transition

```mermaid
sequenceDiagram
    participant B as Browser
    participant A as API
    participant D as Database
    participant C as Redis

    B->>A: PATCH /issues/42 {status: "in_progress"} + Cookie + X-CSRF-Token
    A->>A: Verify CSRF (cookie == header)
    A->>A: Decode access token from cookie
    A->>D: Fetch issue #42 (with project, assignee)
    D-->>A: Issue (status=open, project_id=1)
    A->>A: Authorization check (creator OR assignee OR project member)
    A->>A: Validate transition: open → in_progress ✓
    A->>D: UPDATE issue SET status='in_progress', updated_at=now()
    A->>C: INVALIDATE "tracer:issues:*"
    A-->>B: 200 IssueRead
```

### Token Refresh Flow

```mermaid
sequenceDiagram
    participant B as Browser
    participant A as API
    participant D as Database

    B->>A: POST /auth/refresh (refresh_token in cookie)
    A->>A: Decode refresh JWT (verify signature + type="refresh")
    A->>D: Lookup token by SHA-256(jwt) WHERE revoked=false
    D-->>A: Token record (valid, not expired)
    A->>D: UPDATE token SET revoked=true (single-use)
    A->>A: Generate new access + refresh token pair
    A->>D: INSERT new refresh token hash
    A-->>B: Set-Cookie (new access + refresh + csrf)
```

### Project Invitation Flow

```mermaid
sequenceDiagram
    participant O as Owner Browser
    participant A as API
    participant D as Database
    participant E as SMTP
    participant I as Invitee Browser

    O->>A: POST /projects/1/invitations {email: "new@example.com"}
    A->>A: Verify owner/creator of project
    A->>D: Check not already a member
    A->>D: Check no pending invitation
    A->>A: Generate invitation token
    A->>D: INSERT invitation (status=pending)
    A->>E: Send invitation email with accept link
    A-->>O: 201 InvitationRead

    Note over I: Invitee clicks link, logs in

    I->>A: POST /invitations/accept {token: "..."}
    A->>D: Lookup invitation by token (status=pending)
    A->>A: Verify invitee email == current_user.email
    A->>D: INSERT project_member
    A->>D: UPDATE invitation SET status=accepted
    A-->>I: 200 {project_id}
```

---

## Business / Validation Rules

### User Registration

| Field | Rule |
|-------|------|
| `email` | Valid email format (RFC 5322), unique |
| `username` | 3-50 chars, alphanumeric + underscore only, unique |
| `password` | 8-128 chars, must contain: 1 uppercase, 1 lowercase, 1 digit, 1 special char |

### Issue Validation

| Field | Rule |
|-------|------|
| `title` | 1-200 chars, required |
| `description` | Required on create (min 1 char), optional on update |
| `status` | Must be valid enum value; transitions enforced |
| `priority` | Must be valid enum value |
| `assignee_id` | Must reference existing user (or empty) |
| `project_id` | Required on create; must reference project user is member of |
| `tags` | Array of strings, each max 50 chars, normalized to lowercase |

### Comment Validation

| Field | Rule |
|-------|------|
| `body` | Required, min 1 char |
| `parent_id` | If set, must reference a comment on the same issue |

### Authorization Matrix

| Action | Creator | Assignee | Project Member | Owner Role |
|--------|---------|----------|----------------|------------|
| View issue | ✓ | ✓ | ✓ | ✓ |
| Create issue | — | — | ✓ | ✓ |
| Update issue | ✓ | ✓ | ✓ | ✓ |
| Delete issue | ✓ | — | — | ✓ |
| Edit comment | Author only | — | — | Project owner |
| Delete comment | Author only | — | — | Project owner |
| Update project | — | — | — | Creator/Owner |
| Delete project | — | — | — | Creator/Owner |
| Manage members | — | — | — | Creator/Owner |

---

## Error Handling

### HTTP Status Codes

| Code | Usage |
|------|-------|
| 200 | Successful read/update |
| 201 | Successful creation |
| 204 | Successful deletion / password change |
| 400 | Validation errors, invalid state transitions |
| 401 | Missing/invalid/expired authentication |
| 403 | Authenticated but not authorized |
| 404 | Resource not found |
| 409 | Conflict (duplicate email, username, invitation) |
| 422 | Request body validation failure (Pydantic) |
| 429 | Rate limit exceeded |
| 500 | Unhandled server error (details never leaked) |

### Error Response Format

```json
{
  "detail": "Human-readable error message"
}

// Validation errors (422)
{
  "detail": [
    {
      "loc": ["body", "password"],
      "msg": "Password must contain at least one uppercase letter",
      "type": "value_error"
    }
  ]
}
```

### Retry Strategy

- **Database connections**: `pool_pre_ping=True` detects stale connections before use
- **Redis cache**: No retry on failure; graceful fallback to cache miss
- **Email delivery**: Best-effort, no retry queue; failures logged
- **Token refresh**: Client-side interceptor retries original request after successful refresh

---

## Edge Cases

| Scenario | Handling |
|----------|----------|
| Concurrent status updates | Last-write-wins (no optimistic locking in MVP) |
| Refresh token reuse (replay attack) | Token is single-use; second use returns 401 |
| User deleted while logged in | Next request fails auth (user lookup returns None) |
| Assignee deleted | `SET NULL` — issue becomes unassigned |
| Project deleted | `CASCADE` — all issues, members, invitations removed |
| Comment parent deleted | `CASCADE` — all replies removed with parent |
| Invitation for existing member | Returns 409 Conflict |
| Self-invitation | Returns 409 (user is already a member as creator) |
| Empty tag list on update | Clears all tags from issue |
| `null` tags on update | Tags left unchanged |
| SQL injection in search `q` | ILIKE pattern characters escaped (`%`, `_`, `\`) |
| CSRF token mismatch | Returns 403 (middleware rejects before handler) |
| Expired access token | Client interceptor triggers refresh, retries original request |
| Expired refresh token | Client redirects to login page |

---

## Performance Targets

| Metric | Target | Strategy |
|--------|--------|----------|
| Issue list (cached) | < 50ms | Redis cache with 30s TTL |
| Issue list (cold) | < 200ms | Indexed queries, eager loading |
| Issue create/update | < 150ms | Single transaction, async I/O |
| Auth (login/refresh) | < 100ms | Bcrypt cost=12 (~100ms), JWT is fast |
| Frontend initial load | < 2s (3G) | Code splitting, lazy routes, gzip/brotli |
| Frontend navigation | < 100ms | Client-side routing, prefetched queries |

### Caching Strategy

| Resource | Cache Key Pattern | TTL | Invalidation |
|----------|-------------------|-----|--------------|
| Issue list | `tracer:issues:{sha256(params)}` | 30s | On any issue create/update/delete |
| Single issue | Not cached (always fresh) | — | — |
| Project list | Not cached | — | — |
| User list | Not cached | — | — |

### Database Indexing

| Table | Indexed Columns | Purpose |
|-------|----------------|---------|
| `users` | `email`, `username` | Login lookup, uniqueness |
| `issues` | `status`, `priority`, `assignee_id`, `created_by`, `project_id` | Filter queries |
| `tags` | `name` | Search by tag |
| `comments` | `issue_id` | List comments for issue |
| `refresh_tokens` | `token_hash`, `user_id` | Token lookup, revoke-all |
| `email_tokens` | `token_hash` | Verification/reset lookup |
| `project_invitations` | `token` | Accept invitation lookup |

---

## Test Strategy

### Backend Testing

| Layer | Framework | Scope |
|-------|-----------|-------|
| Unit | pytest | Service methods, validators, security utilities |
| Integration | pytest + httpx | Full request→response through API |
| Database | SQLite in-memory | Schema correctness, repository queries |

**Test Configuration:**
- `pytest.ini` configures asyncio mode
- `conftest.py` provides: test DB session, test client, authenticated user fixture
- All tests run in CI with SQLite (no external dependencies)

**Coverage Targets:**
- Auth flows: login, register, refresh, logout, email verification, password reset
- Issue CRUD: create, read, update (with transitions), delete, list (with filters)
- Comments: create, edit, delete, nested replies
- Authorization: role checks, resource ownership
- Edge cases: duplicate detection, invalid transitions, expired tokens

### Frontend Testing

| Layer | Framework | Scope |
|-------|-----------|-------|
| Unit | Vitest + Testing Library | Component rendering, hooks |
| Integration | Vitest + MSW | API interaction, auth flows |
| Smoke | Vitest | App renders without crashing |

**Test Configuration:**
- MSW (Mock Service Worker) intercepts API calls
- `renderWithRouter` helper wraps with all providers
- Tests run in jsdom environment

---

## Dependencies

### Backend (Key Packages)

| Package | Version | Purpose |
|---------|---------|---------|
| fastapi | 0.136.1 | Web framework |
| uvicorn | 0.46.0 | ASGI server |
| sqlalchemy | 2.0.49 | ORM + query builder |
| asyncpg | 0.31.0 | PostgreSQL async driver |
| aiosqlite | 0.22.1 | SQLite async driver (tests) |
| alembic | 1.18.4 | Schema migrations |
| python-jose | 3.5.0 | JWT encoding/decoding |
| bcrypt | 5.0.0 | Password hashing |
| pydantic | 2.13.3 | Request/response validation |
| pydantic-settings | 2.14.0 | Environment variable loading |
| slowapi | 0.1.9 | Rate limiting |
| redis | 5.3.1 | Cache + rate limit backend |
| aiosmtplib | 3.0.2 | Async email sending |
| httpx | 0.28.1 | Test client |
| pytest | 9.0.3 | Test framework |

### Frontend (Key Packages)

| Package | Version | Purpose |
|---------|---------|---------|
| react | 19.2.5 | UI library |
| react-router-dom | 7.14.2 | Client-side routing |
| @tanstack/react-query | 5.100.6 | Server state management |
| axios | 1.15.2 | HTTP client |
| react-window | 2.2.7 | Virtualized lists |
| vite | 8.0.10 | Build tool |
| typescript | 6.x | Type checking |
| vitest | 3.x | Test runner |
| msw | 2.x | API mocking for tests |
| @testing-library/react | 16.x | Component testing utilities |

---

## Migration Strategy

All schema changes are managed via Alembic with sequential revision files:

| # | Revision | Description |
|---|----------|-------------|
| 1 | `3165e5734b3f` | Create `users` and `refresh_tokens` tables |
| 2 | `5b5955be73cc` | Add `email_tokens` table |
| 3 | `a1b2c3d4e5f6` | Add `issues`, `tags`, `comments` tables |
| 4 | `b2c3d4e5f6g7` | Add `role` column to `users` (default "dev") |
| 5 | `c3d4e5f6g7h8` | Add `projects`, `project_members` tables + `project_id` FK on issues |
| 6 | `d4e5f6g7h8i9` | Add `parent_id` to `comments` (nested replies) |
| 7 | `e5f6g7h8i9j0` | Add performance indexes (status, priority, assignee_id, project_id) |
| 8 | `e5f6g7h8i9j1` | Add `project_invitations` table |
| 9 | `g7h8i9j0k1l2` | Add `pinned_projects` table |
| 10 | `h8i9j0k1l2m3` | Add `project_tags` table |

**Migration Workflow:**
```bash
# Create new migration
alembic revision --autogenerate -m "description"

# Apply migrations
alembic upgrade head

# Rollback one step
alembic downgrade -1
```

Migrations run automatically on container startup (`alembic upgrade head` in app startup). The CI runner cannot reach the private-VPC RDS instance directly.
