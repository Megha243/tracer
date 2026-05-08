# CLAUDE.md

Guidance for Claude Code when working in this repository. This file is committed to the repo so every teammate gets the same rules on clone.

## Project: Tracer — Issue Tracker

2-sprint group project. Minimal issue tracker with JWT auth, issues, comments, filters. Deployed to AWS with CI/CD via GitHub Actions.

**Stack**
- Backend: **FastAPI** + SQLAlchemy + Alembic, JWT via `python-jose`/`fastapi-jwt-auth` (team pick), Postgres (SQLite for local if needed), `pytest`
- Frontend: React + TypeScript + Vite
- Infra: S3/CloudFront (or Amplify) for SPA, Beanstalk/Lightsail (Docker) for API, RDS Postgres
- CI/CD: GitHub Actions (backend `pytest`, frontend `npm run build`, manual approval for prod)

> **Framework decision (2026-04-24):** the team chose **FastAPI**, not Django/DRF. Earlier drafts of this file said DRF — that is superseded. Treat any lingering DRF references as stale and fix them when you notice them.

## Current State (snapshot — 2026-04-24)

High-level view of what's actually in the repo right now. Update this when the answer to "what exists?" changes.

- **Branch:** `dev` (active). Main is `main`.
- **Backend (`backend/`):** FastAPI scaffold (`fastapi`, `uvicorn`, `sqlalchemy`, `alembic`, `psycopg2-binary`, `pytest` in `requirements.txt`). Layout: `app/{api,core,models,repositories,schemas,services}` + `main.py` + `alembic.ini`. JWT lib not yet pinned — add when auth work begins.
- **Frontend (`frontend/`):** React 19 + TypeScript + Vite 8, `react-router-dom` v7, `axios`. Pages scaffolded under `src/pages/` (`Login`, `Register`, `Dashboard`, `IssueList`, `IssueDetail`, `CreateIssue`, `EditIssue`, `NotFound`) with routing in `src/routes/AppRoutes.tsx`. Linting via flat-config ESLint.
- **Docs (`docs/`):** contains `HLD.md` and `LLD.md` only. **`docs/standards/` does not exist yet** even though this file treats it as source of truth — create it before relying on it, or flag the gap.
- **Root README:** still default GitLab boilerplate; needs to be replaced with project-specific setup/demo instructions (per Acceptance Criteria).
- **Uncommitted work:** dev branch has many modified files staged/unstaged across frontend and config — treat the working tree as in-flight, not a clean baseline.
- **CI/CD:** no `.github/workflows/` yet. Outline below is the target, not the current state.
- **Infra:** nothing deployed. AWS setup is still ahead on the two-week plan.

## Change Log / Drift from Spec

Track decisions and deviations from the original spec **here** so future sessions don't re-discover them. Append entries dated `YYYY-MM-DD`, newest on top. Keep each entry to 1–3 lines: what changed, why, and whether it's intentional or pending cleanup.

**How Claude should use this section:**
- Before acting, read this list so you don't fight a decision that was already made.
- When you (or the user) make a change that conflicts with the spec above — different framework choice, renamed endpoint, skipped feature, swapped library, deviation from the two-week plan — add a line here as part of the same change.
- When a drift item is reconciled (e.g., backend migrated to DRF), move the entry to a `### Resolved` subsection with the resolution date instead of deleting it.

### Open drift

- **2026-04-24 — Root `README.md` is GitLab default template.** Needs project-specific setup, env, deploy, and demo-credential sections before the project is demo-ready.

### Resolved

- **2026-04-24 — Framework: FastAPI (not Django/DRF).** Team decision to keep the existing FastAPI scaffold and drop the earlier DRF direction. Spec, stack, API section, and commands updated in this file accordingly.
- **2026-05-04 — `docs/standards/` directory created.** All 15 standards files now exist. Drift entry closed.
- **2026-05-04 — JWT library selected.** Using `python-jose` + `passlib[bcrypt]`. Pinned in `requirements.txt`.
- **2026-05-04 — CI/CD platform mismatch corrected.** CLAUDE.md CI outline updated: actual CI is `.gitlab-ci.yml` deploying backend to Render (Docker/Kaniko) and frontend to Netlify. Earlier GitHub Actions + AWS references were aspirational, not current.

## Repo Layout

- `backend/` — FastAPI app (`backend/app/{api,core,models,repositories,schemas,services}`, `main.py`, `alembic.ini`, `requirements.txt`)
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

## API Surface (FastAPI)

- `POST   /api/v1/auth/register`
- `POST   /api/v1/auth/login` → `{access, refresh}`
- `POST   /api/v1/auth/refresh`
- `GET    /api/v1/issues`  ·  `POST /api/v1/issues`
- `GET    /api/v1/issues/{id}`  ·  `PUT|PATCH|DELETE /api/v1/issues/{id}`
- `GET    /api/v1/issues/{id}/comments`  ·  `POST /api/v1/issues/{id}/comments`
- `GET    /api/v1/issues?status=&priority=&assignee=&q=&tag=`

Server-side validation required on all write endpoints.

## Architecture

React SPA (S3/CloudFront or Amplify) → FastAPI (Beanstalk/Lightsail, Docker) → RDS Postgres. SQLAlchemy models, Alembic migrations.

## Two-Week Plan

1. Service & DB design
2. Bootstrap & Auth: FastAPI + JWT, React+TS scaffold, Login/Register, backend auth tests
3. Issues CRUD: SQLAlchemy models, Pydantic schemas, routers/services; list/create/edit UI; tests
4. Comments + Filters: endpoints + UI; filters; search; tests
5. CI/CD wiring: GitHub Actions (backend tests, frontend build), pre-commit, mypy
6. AWS: SPA (S3+CloudFront or Amplify), staging API (EB/Lightsail)
7. RDS + promote: RDS Postgres; point API; manual approval step for prod
8. Polish & E2E: Playwright/Cypress smoke; validations, loaders; README & demo recording

## CI/CD Outline

Actual CI is `.gitlab-ci.yml` (not GitHub Actions). Backend deploys to **Render** via Docker/Kaniko, frontend deploys to **Netlify**.

**Stages:** `lint` → `test` → `build` → `deploy`

**Backend jobs**
- `backend-lint` — `ruff check .`
- `backend-test` — `pip install -r requirements.txt && pytest -q` (SQLite in-memory)
- `backend-build-image` — Kaniko builds Docker image, pushes to DockerHub
- `backend-deploy` — curl Render deploy hook (dev/main branches only)
- `backend-migrate` — `alembic upgrade head` post-deploy

**Frontend jobs**
- `frontend-lint` — `npm run lint`
- `frontend-test` — `npm test`
- `frontend-build` — `npm run build` (artifact: `frontend/dist`)
- `frontend-deploy-preview` — Netlify draft deploy for branches
- `frontend-deploy-prod` — Netlify production deploy (main branch only)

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
- Migrate: `alembic upgrade head`
- Run: `uvicorn app.main:app --reload`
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
