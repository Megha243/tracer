# API Design Standards

Conventions for building our REST API. Consistency across endpoints makes the frontend's life easier and the backend's easier to reason about.

## Base URL

```
Development:  http://localhost:8000/api
Staging:      https://staging-api.tracer.app/api
Production:   https://api.tracer.app/api
```

Versioning via path: `/api/v1/...` when we need v2.

---

## Resource Naming

- **Plural nouns** for resources: `/issues`, `/projects`, `/users`
- **Lowercase**, single words preferred
- **Nested for clear ownership:** `/projects/{id}/issues`
- **Max 2 levels of nesting.** Use top-level IDs after that:
  - Good: `GET /comments/{id}`
  - Bad:  `GET /projects/1/issues/5/comments/3`

---

## HTTP Methods

| Method | Purpose | Safe? | Idempotent? |
|--------|---------|-------|-------------|
| `GET` | Retrieve | Yes | Yes |
| `POST` | Create | No | No |
| `PUT` | Full update (replace) | No | Yes |
| `PATCH` | Partial update | No | Yes |
| `DELETE` | Remove | No | Yes |

### Choose PATCH over PUT

For our use case, almost always use `PATCH`. Clients rarely send the full resource.

---

## Status Codes

### Success

| Code | When |
|------|------|
| `200 OK` | Successful GET, PATCH, PUT |
| `201 Created` | Successful POST that created a resource |
| `204 No Content` | Successful DELETE, or any operation with no body |

### Client Errors

| Code | When | Example |
|------|------|---------|
| `400 Bad Request` | Malformed request, business rule violation | Assignee not a project member |
| `401 Unauthorized` | No auth or invalid token | Missing `Authorization` header |
| `403 Forbidden` | Authenticated but not allowed | Non-owner trying to delete issue |
| `404 Not Found` | Resource doesn't exist | Invalid issue ID |
| `409 Conflict` | Resource state conflict | Email already registered |
| `422 Unprocessable Entity` | Validation error (Pydantic) | Missing required field |
| `429 Too Many Requests` | Rate limit hit | — |

### Server Errors

| Code | When |
|------|------|
| `500 Internal Server Error` | Unexpected crash — should never happen, fix if it does |
| `503 Service Unavailable` | DB down, maintenance mode |

**Never return 200 with `{"error": "..."}`.** Use the right status code.

---

## Request Format

### Headers

```
Content-Type: application/json
Authorization: Bearer <access_token>
```

### Body (JSON)

- Use **camelCase** in JSON keys (to match frontend conventions)
- Use ISO 8601 for dates: `"2026-04-24T10:30:00Z"`
- Use string enums for choices: `"priority": "high"`

```json
{
  "title": "Login broken",
  "description": "Can't log in on Safari",
  "priority": "high",
  "assigneeId": 42,
  "tagNames": ["bug", "urgent"]
}
```

### Query Parameters

- **snake_case or camelCase?** Pick one. We use `snake_case` for consistency with backend code.
- Filters: `?status=open&priority=high`
- Search: `?q=<term>`
- Pagination: `?page=1&size=20`
- Sorting: `?sort=created_at&order=desc`

---

## Response Format

### Success — Single Resource

```json
{
  "id": 123,
  "displayKey": "TRACE-42",
  "title": "Login broken",
  "status": "open",
  "priority": "high",
  "createdBy": {
    "id": 1,
    "email": "alice@example.com"
  },
  "assignee": {
    "id": 2,
    "email": "bob@example.com"
  },
  "tags": ["bug", "urgent"],
  "createdAt": "2026-04-24T10:30:00Z",
  "updatedAt": "2026-04-24T11:00:00Z"
}
```

### Success — List / Paginated

```json
{
  "items": [
    { "id": 1, "title": "..." },
    { "id": 2, "title": "..." }
  ],
  "total": 127,
  "page": 1,
  "size": 20,
  "totalPages": 7
}
```

Always use `items` as the key. Consistent across all list endpoints.

### Error Format

All errors follow the same shape:

```json
{
  "error": {
    "code": "not_found",
    "message": "Issue with id 123 was not found",
    "details": null
  }
}
```

For validation errors (422), include per-field details:

```json
{
  "error": {
    "code": "validation_error",
    "message": "Request validation failed",
    "details": [
      {
        "field": "title",
        "message": "String should have at least 1 character"
      },
      {
        "field": "priority",
        "message": "Input should be 'low', 'medium', 'high' or 'critical'"
      }
    ]
  }
}
```

Error codes are **snake_case strings** that frontend can match on:

| Code | Status |
|------|--------|
| `not_found` | 404 |
| `forbidden` | 403 |
| `unauthorized` | 401 |
| `validation_error` | 422 |
| `bad_request` | 400 |
| `conflict` | 409 |
| `rate_limited` | 429 |
| `internal_error` | 500 |

---

## Authentication

### JWT Bearer Tokens

```
Authorization: Bearer eyJhbGciOiJIUzI1NiJ9...
```

- **Access token** — 30 minutes, sent with every request
- **Refresh token** — 7 days, only sent to `/auth/refresh`

### Flow

```
POST /auth/register → 201 + user info (no token, must login after)
POST /auth/login    → 200 + { "access": "...", "refresh": "..." }
POST /auth/refresh  → 200 + { "access": "..." }  (when access expires)
GET  /auth/me       → 200 + current user profile
```

### On 401

Frontend automatically:
1. Tries to refresh using refresh token
2. If refresh succeeds, retries original request
3. If refresh fails, redirects to login

---

## Pagination

All list endpoints paginate.

### Request
```
GET /api/projects/1/issues?page=1&size=20
```

### Response
```json
{
  "items": [...],
  "total": 127,
  "page": 1,
  "size": 20,
  "totalPages": 7
}
```

### Limits
- Default size: 20
- Max size: 100
- Default page: 1

---

## Filtering

Use query params for all filters:

```
GET /issues?status=open&priority=high&assignee=5
```

### Rules
- **Empty string = no filter.** `?status=` behaves like omitting `status`.
- **Invalid values = 400.** `?status=banana` should reject.
- **Multiple values:** use repeated params (`?status=open&status=in_progress`) or comma-separated (`?status=open,in_progress`). Pick one and stick with it — we use comma-separated.

---

## Search

Single search param: `q`.

```
GET /issues?q=login
```

- Case-insensitive
- Searches `title` field only (MVP)
- Combines with filters via AND

---

## Sorting

```
GET /issues?sort=created_at&order=desc
```

- `sort`: field name
- `order`: `asc` or `desc` (default: `desc` for timestamps, `asc` otherwise)
- Whitelist sortable fields per resource (don't let users sort by arbitrary columns)

---

## Dates and Times

- **Always return UTC** in ISO 8601 format: `"2026-04-24T10:30:00Z"`
- **Accept UTC** in requests — clients convert from local time
- **Never use Unix timestamps** in responses (harder to read, timezone ambiguous)

---

## Enumerations

Always use **lowercase strings** for enum values:

```json
{
  "status": "in_progress",
  "priority": "high"
}
```

Not:
```json
{
  "status": "IN_PROGRESS",
  "priority": 2
}
```

Document allowed values in OpenAPI (Pydantic enums handle this automatically).

---

## Endpoint Reference (Tracer MVP)

### Auth
```
POST   /api/auth/register              Register new user
POST   /api/auth/login                 Login, returns tokens
POST   /api/auth/refresh               Refresh access token
GET    /api/auth/me                    Current user profile
```

### Users
```
GET    /api/users                      List users (for assignee dropdown)
```

### Projects
```
GET    /api/projects                   List user's projects
POST   /api/projects                   Create project
GET    /api/projects/{id}              Project details
PATCH  /api/projects/{id}              Update project
DELETE /api/projects/{id}              Delete project (owner only)

POST   /api/projects/{id}/members      Add member
DELETE /api/projects/{id}/members/{user_id}   Remove member
```

### Issues
```
GET    /api/projects/{id}/issues       List issues (with filters)
POST   /api/projects/{id}/issues       Create issue
GET    /api/issues/{id}                Issue details
PATCH  /api/issues/{id}                Update issue
DELETE /api/issues/{id}                Delete issue (owner only)
```

### Comments
```
GET    /api/issues/{id}/comments       List comments
POST   /api/issues/{id}/comments       Add comment
DELETE /api/comments/{id}              Delete comment (author only)
```

### Tags
```
GET    /api/tags                       List all tags
```

### Health
```
GET    /api/health                     Health check (200 OK)
```

---

## CORS

Staging and prod API allow only specific origins:

```python
CORS_ORIGINS = [
    "http://localhost:5173",
    "https://staging.tracer.app",
    "https://tracer.app",
]
```

Never use `allow_origins=["*"]` with `allow_credentials=True`.

---

## Rate Limiting

Not implemented for MVP, but planned:

- Login endpoint: 5 requests per minute per IP
- General endpoints: 100 requests per minute per user

Return `429` with `Retry-After` header when limited.

---

## OpenAPI / Swagger

FastAPI generates automatic OpenAPI docs. Available at:

- **Swagger UI:** `/docs`
- **ReDoc:** `/redoc`
- **Raw schema:** `/openapi.json`

### Requirements
- **Every endpoint has a docstring** or `summary=` that describes it
- **Every endpoint has a `response_model`**
- **Every endpoint is tagged** (`tags=["auth"]`, etc.)
- **Error responses documented** via `responses={403: {"model": ErrorResponse}}`

The `/docs` page IS the API documentation. If it's ugly or wrong, the API is ugly or wrong.

---

## Idempotency

POST requests are not idempotent by default. If needed later, support `Idempotency-Key` header on critical endpoints (not in MVP).

DELETE: we return 404 when the resource doesn't exist (for clarity over idempotency).

---

## Versioning Strategy

For the MVP, we're at v1 (implicit, no version in URL). If we ever break the API:

```
/api/v2/issues   ← new version
/api/v1/issues   ← keep running 6 months with deprecation header
```

Breaking changes include:
- Removing fields
- Renaming fields
- Changing types
- Changing status codes

Non-breaking (no version bump needed):
- Adding optional fields to responses
- Adding optional params to requests
- Adding new endpoints
