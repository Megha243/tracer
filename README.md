# Tracer — Issue Tracker

[![Pipeline](https://git.epam.com/anshul_sharma1/tracer/badges/dev/pipeline.svg)](https://git.epam.com/anshul_sharma1/tracer/-/pipelines)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

A full-stack issue tracking application with project boards, real-time collaboration, and team management — built for teams that need lightweight, self-hosted project management.

---

## Description

Tracer solves the problem of teams needing a simple, fast issue tracker without the overhead of enterprise tools. It provides:

- **JWT-based authentication** with email verification, password reset, and session management
- **Project workspaces** with member invitations, role-based access, and pinned favorites
- **Issue management** with status workflows, priority levels, tags, and assignees
- **Kanban boards** with drag-and-drop status transitions
- **Threaded comments** with nested replies
- **Filtering and search** across issues by status, priority, assignee, tags, and text

Built for small-to-medium development teams who want to self-host their project management.

---

## Prerequisites

| Dependency | Version | Purpose |
|------------|---------|---------|
| Python | 3.11+ | Backend runtime |
| Node.js | 20+ | Frontend build toolchain |
| PostgreSQL | 15+ | Production database |
| Redis | 7+ | Caching & rate limiting (optional) |
| Docker | 24+ | Containerized deployment (optional) |

---

## Installation

### Backend

```bash
cd backend

# Create and activate virtual environment
python -m venv ../venv
source ../venv/bin/activate        # Linux/macOS
# ..\venv\Scripts\Activate.ps1    # Windows PowerShell

# Install dependencies
pip install -r requirements.txt

# Configure environment
cp .env.example .env
# Edit .env with your database URL and secrets

# Run database migrations
alembic upgrade head
```

### Frontend

```bash
cd frontend

# Install dependencies
npm install

# Configure environment
cp .env.example .env
# Edit .env — set VITE_API_BASE_URL to your backend URL
```

---

## Usage

### Development

```bash
# Terminal 1 — Backend (from backend/)
uvicorn app.main:app --reload --port 8000

# Terminal 2 — Frontend (from frontend/)
npm run dev
```

The frontend dev server starts at `http://localhost:5173` and proxies API requests to the backend at `http://localhost:8000`.

### Production (Docker)

```bash
docker compose up --build
```

Backend serves on port 8080, frontend is built as static assets deployed to S3/CloudFront.

### Running Tests

```bash
# Backend tests (uses SQLite in-memory)
cd backend && pytest -q

# Frontend tests
cd frontend && npm test
```

### Linting

```bash
# Backend
cd backend && ruff check .

# Frontend
cd frontend && npm run lint
```

---

## Configuration

### Backend Environment Variables

| Variable | Default | Description |
|----------|---------|-------------|
| `DATABASE_URL` | — | PostgreSQL connection string (`postgresql+asyncpg://...`) |
| `SECRET_KEY` | — | JWT access token signing key |
| `REFRESH_SECRET_KEY` | — | JWT refresh token signing key |
| `ALGORITHM` | `HS256` | JWT signing algorithm |
| `ACCESS_TOKEN_EXPIRE_MINUTES` | `60` | Access token TTL |
| `REFRESH_TOKEN_EXPIRE_DAYS` | `7` | Refresh token TTL |
| `BACKEND_CORS_ORIGINS` | `http://localhost:5173` | Comma-separated allowed origins |
| `REDIS_URL` | _(empty)_ | Redis URL for caching/rate limiting; falls back to in-memory |
| `RATE_LIMIT_LOGIN` | `5/minute` | Login endpoint rate limit |
| `RATE_LIMIT_REGISTER` | `10/hour` | Registration rate limit |
| `SMTP_HOST` | _(empty)_ | SMTP server for email (verification, invitations) |
| `SMTP_PORT` | `587` | SMTP port |
| `SMTP_USERNAME` | _(empty)_ | SMTP credentials |
| `SMTP_PASSWORD` | _(empty)_ | SMTP credentials |
| `SMTP_FROM_EMAIL` | _(empty)_ | Sender address |
| `FRONTEND_PUBLIC_URL` | `http://localhost:5173` | Frontend URL for email links |
| `COOKIE_SECURE` | `false` | Set `true` in production (HTTPS) |
| `COOKIE_SAMESITE` | `lax` | Cookie SameSite policy |
| `LOG_LEVEL` | `INFO` | Logging level |
| `LOG_FORMAT` | `text` | `text` or `json` (structured for cloud) |

### Frontend Environment Variables

| Variable | Default | Description |
|----------|---------|-------------|
| `VITE_API_BASE_URL` | `http://localhost:8000/api/v1` | Backend API base URL |

---

## API Reference

All endpoints are prefixed with `/api/v1`. Interactive documentation available at `/docs` (Swagger UI) and `/redoc` when the backend is running.

### Authentication (`/auth`)

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| POST | `/auth/register` | No | Register new user |
| POST | `/auth/login` | No | Login → sets HttpOnly cookies |
| POST | `/auth/refresh` | No | Rotate refresh token |
| POST | `/auth/logout` | No | Revoke session |
| POST | `/auth/verify-email` | No | Verify email address |
| POST | `/auth/forgot-password` | No | Request password reset |
| POST | `/auth/reset-password` | No | Reset password via token |

### Issues (`/issues`)

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| GET | `/issues` | Yes | List issues (paginated, filterable) |
| POST | `/issues` | Yes | Create issue |
| GET | `/issues/{id}` | Yes | Get issue detail |
| PATCH | `/issues/{id}` | Yes | Update issue |
| DELETE | `/issues/{id}` | Yes | Delete issue |

### Comments (`/issues/{id}/comments`)

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| GET | `/issues/{id}/comments` | Yes | List comments |
| POST | `/issues/{id}/comments` | Yes | Add comment |
| PATCH | `/issues/{id}/comments/{cid}` | Yes | Edit comment |
| DELETE | `/issues/{id}/comments/{cid}` | Yes | Delete comment |

### Projects (`/projects`)

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| POST | `/projects` | Yes | Create project |
| GET | `/projects` | Yes | List my projects |
| GET | `/projects/{id}` | Yes | Get project |
| PATCH | `/projects/{id}` | Yes | Update project |
| DELETE | `/projects/{id}` | Yes | Delete project |
| POST | `/projects/{id}/pin` | Yes | Pin project |
| DELETE | `/projects/{id}/pin` | Yes | Unpin project |
| POST | `/projects/{id}/members` | Yes | Add member |
| DELETE | `/projects/{id}/members` | Yes | Remove member |

### Users (`/users`)

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| GET | `/users/me` | Yes | Current user profile |
| PATCH | `/users/me` | Yes | Update profile |
| POST | `/users/me/change-password` | Yes | Change password |
| GET | `/users` | Yes | List all users |

---

## Contributing

1. Fork the repository
2. Create a feature branch: `git checkout -b feature/your-feature`
3. Follow conventions in `docs/standards/` (commit messages, branch naming, code style)
4. Write tests for new functionality
5. Run `pytest -q` and `npm test` — all must pass
6. Submit a merge request against `dev`

See `docs/standards/` for detailed guidelines on code style, naming, commits, and PR format.

---

## License

MIT — see [LICENSE](LICENSE) for full text.

---

## Changelog

See [CHANGELOG.md](CHANGELOG.md) or the Git history on the `main` branch for release notes.
