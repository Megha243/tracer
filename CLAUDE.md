# CLAUDE.md

Guidance for Claude Code when working in this repository. This file is committed to the repo so every teammate gets the same rules on clone.

## Project: Tracer — Issue Tracker

2-sprint group project. Minimal issue tracker with JWT auth, issues, comments, filters. Deployed to AWS with CI/CD via GitHub Actions.

**Stack**
- Backend: Django REST Framework + SimpleJWT, Postgres (SQLite for local if needed)
- Frontend: React + TypeScript + Vite
- Infra: S3/CloudFront (or Amplify) for SPA, Beanstalk/Lightsail (Docker) for API, RDS Postgres
- CI/CD: GitHub Actions (backend `pytest`, frontend `npm run build`, manual approval for prod)

> Note: existing scaffold has `alembic.ini` and FastAPI-style `.gitignore` entries. The spec is **DRF**. If you touch backend, confirm with the team before adding/removing framework files.

## Repo Layout

- `backend/` — DRF API (`backend/app/`, `requirements.txt`)
- `frontend/` — React + TS + Vite (`frontend/src/`)
- `docs/standards/` — team standards; **source of truth** for all code/process rules

## Standards — read before changing code

Always consult `docs/standards/` for the relevant topic before making changes:

- `coding-standards.md`, `naming-conventions.md`, `commenting-standards.md` — code style
- `api-standards.md` — API design (matches the surface below)
- `testing-standards.md` — test expectations
- `security-checklist.md` — security requirements (JWT handling, secrets, CORS, etc.)
- `git-workflow.md`, `branch-naming.md`, `commit-conventions.md` — VCS rules
- `pr-guidelines.md`, `code-review.md` — PR format and reviews
- `definition-of-done.md` — verify before marking work complete
- `agile-workflow.md`, `dev-environment.md` — process and setup

If a user request conflicts with a standard, flag it and prefer the standard unless explicitly overridden.

## MVP Scope

- **Auth:** register, login, refresh (JWT)
- **Issues:** CRUD with `priority`, `status`, `assignee`, `tags`
- **Comments:** add/list per issue
- **Filters:** `status`, `priority`, `assignee`, search by `title` (`q`)
- **UI:** Login/Register, Issue List (with filters), Create/Edit Issue, Issue Detail (+comments)

## API Surface (DRF)

- `POST   /api/auth/register`
- `POST   /api/auth/login` → `{access, refresh}`
- `POST   /api/auth/refresh`
- `GET    /api/issues`  ·  `POST /api/issues`
- `GET    /api/issues/{id}`  ·  `PUT|PATCH|DELETE /api/issues/{id}`
- `GET    /api/issues/{id}/comments`  ·  `POST /api/issues/{id}/comments`
- `GET    /api/issues?status=&priority=&assignee=&q=`

Server-side validation required on all write endpoints.

## Architecture

React SPA (S3/CloudFront or Amplify) → DRF API (Beanstalk/Lightsail, Docker) → RDS Postgres.

## Two-Week Plan

1. Service & DB design
2. Bootstrap & Auth: DRF + SimpleJWT, React+TS scaffold, Login/Register, backend auth tests
3. Issues CRUD: models, viewsets, serializers; list/create/edit UI; tests
4. Comments + Filters: endpoints + UI; filters; search; tests
5. CI/CD wiring: GitHub Actions (backend tests, frontend build), pre-commit, mypy
6. AWS: SPA (S3+CloudFront or Amplify), staging API (EB/Lightsail)
7. RDS + promote: RDS Postgres; point API; manual approval step for prod
8. Polish & E2E: Playwright/Cypress smoke; validations, loaders; README & demo recording

## CI/CD Outline

**Backend job**
```yaml
- uses: actions/setup-python@v5
  with: { python-version: '3.11' }
- run: pip install -r backend/requirements.txt
- run: pytest -q
```

**Frontend job**
```yaml
- uses: actions/setup-node@v4
  with: { node-version: '20' }
- run: npm ci --prefix frontend
- run: npm run build --prefix frontend
- uses: actions/upload-artifact@v4
  with: { name: frontend-dist, path: frontend/dist }
```

Deploy workflow must include a **manual approval step** for prod.

## Acceptance Criteria

- JWT auth works end-to-end from SPA
- Issues CRUD + Comments from UI with server validations
- Filters/search usable on list page
- CI runs tests/build on PRs; deploy workflow exists with manual approval
- Deployed URLs for SPA and API on AWS
- E2E smoke passes: login → create issue → comment → filter
- README includes setup, env, deploy steps, and demo credentials

## Commands

**Backend** (from `backend/`)
- Install: `pip install -r requirements.txt`
- Migrate: `python manage.py migrate`
- Run: `python manage.py runserver`
- Test: `pytest -q`

**Frontend** (from `frontend/`)
- Install: `npm install` (or `npm ci`)
- Dev: `npm run dev`
- Build: `npm run build`
- Lint: `npm run lint`

## Workflow Rules

- Follow `branch-naming.md` and `commit-conventions.md`
- **Never commit directly to `main`**; open a PR
- Do not commit or push unless explicitly asked
- Do not add dependencies without checking with the user
- Never commit secrets; use `.env` (already gitignored) and keep `.env.example` up to date
- Before marking work complete, verify against `definition-of-done.md`
- Prefer editing existing files over creating new ones
- Keep changes scoped to the task
