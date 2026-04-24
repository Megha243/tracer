# Dev Environment Setup

Everything you need to get Tracer running locally.

## Prerequisites

Install these on your machine before cloning the repo:

| Tool | Version | Install |
|------|---------|---------|
| Git | 2.30+ | `git --version` |
| Docker | 24+ | [docker.com](https://docs.docker.com/get-docker/) |
| Docker Compose | v2 | Bundled with Docker Desktop |
| Node.js | 20 LTS | Use [nvm](https://github.com/nvm-sh/nvm) |
| Python | 3.11 | Use [pyenv](https://github.com/pyenv/pyenv) |
| Make | any | Pre-installed on Mac/Linux; Windows use WSL2 |

### Editor

- **VS Code** (recommended) with extensions:
  - Python (ms-python.python)
  - Pylance
  - Ruff (charliermarsh.ruff)
  - ESLint (dbaeumer.vscode-eslint)
  - Prettier (esbenp.prettier-vscode)
  - Tailwind CSS IntelliSense
  - GitLens
- Commit a `.vscode/settings.json` and `.vscode/extensions.json` to the repo so everyone has the same setup.

---

## First-Time Setup

```bash
# 1. Clone
git clone git@github.com:<org>/tracer.git
cd tracer

# 2. Copy env files
cp .env.example .env
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env

# 3. Install pre-commit hooks
pip install pre-commit
pre-commit install

# 4. Start everything
make up

# 5. Run migrations (first time only)
make migrate

# 6. Seed demo data
make seed

# 7. Verify
# Frontend: http://localhost:5173
# Backend docs: http://localhost:8000/docs
# Backend health: http://localhost:8000/api/health
```

---

## Environment Variables

### Root `.env` (Docker Compose)

```bash
POSTGRES_USER=tracer
POSTGRES_PASSWORD=tracer
POSTGRES_DB=tracer
POSTGRES_PORT=5432
```

### Backend `.env`

```bash
DATABASE_URL=postgresql+asyncpg://tracer:tracer@db:5432/tracer
SECRET_KEY=dev-only-change-in-prod-to-a-long-random-string
ACCESS_TOKEN_EXPIRE_MINUTES=30
REFRESH_TOKEN_EXPIRE_DAYS=7
CORS_ORIGINS=["http://localhost:5173"]
ENVIRONMENT=development
LOG_LEVEL=DEBUG
```

### Frontend `.env`

```bash
VITE_API_URL=http://localhost:8000/api
```

**Never commit a real `.env` file.** Only `.env.example` goes into git.

---

## Daily Workflow Commands

| Command | What it does |
|---------|--------------|
| `make up` | Start all services |
| `make down` | Stop all services |
| `make logs` | Tail logs from all services |
| `make migrate` | Apply DB migrations |
| `make makemigration msg="add tags"` | Create a new migration |
| `make seed` | Load demo data |
| `make test` | Run all tests (backend + frontend) |
| `make test-backend` | Run only backend tests |
| `make test-frontend` | Run only frontend tests |
| `make lint` | Lint backend code |
| `make typecheck` | Run mypy on backend |
| `make e2e` | Run Playwright tests |
| `make clean` | Stop and remove volumes (nuke everything) |

---

## Running Without Docker (Optional)

If you prefer running services directly:

### Backend

```bash
cd backend
python -m venv .venv
source .venv/bin/activate        # Windows: .venv\Scripts\activate
pip install -r requirements/dev.txt
alembic upgrade head
uvicorn app.main:app --reload --port 8000
```

### Frontend

```bash
cd frontend
npm install
npm run dev
```

### Database

You still need Postgres. Easiest: `docker run -d -p 5432:5432 -e POSTGRES_PASSWORD=tracer postgres:15`.

---

## Demo Credentials

After running `make seed`:

| Email | Password | Role |
|-------|----------|------|
| `demo@tracer.dev` | `demo1234` | Regular user |
| `admin@tracer.dev` | `admin1234` | Admin/owner of seed project |

---

## Troubleshooting

| Problem | Fix |
|---------|-----|
| `port 5432 already in use` | Another Postgres is running. Stop it or change `POSTGRES_PORT` in `.env` |
| `CORS error in browser` | Check `CORS_ORIGINS` in backend `.env` includes frontend URL |
| `npm install fails` | Delete `node_modules` and `package-lock.json`, run `npm ci` |
| `alembic: target database is not up to date` | Run `make migrate` |
| `ModuleNotFoundError` after pulling | Run `pip install -r requirements/dev.txt` — deps were added |
| Docker using too much memory | Limit memory in Docker Desktop settings to 4GB |
| Stuck? | Run `make clean && make up && make migrate && make seed` (nuclear option) |

---

## Pre-commit Hooks

Installed automatically via `pre-commit install`. Runs on `git commit`:

- **Backend:** ruff (lint + format), mypy (type check)
- **Frontend:** eslint, prettier, tsc --noEmit
- **All:** trailing whitespace, EOF newline, merge conflict markers

Skip with `git commit --no-verify` **only** if absolutely necessary and note it in the PR.

---

## IDE Setup Tips

### VS Code

Add to `.vscode/settings.json`:

```json
{
  "editor.formatOnSave": true,
  "editor.codeActionsOnSave": { "source.fixAll": "explicit" },
  "python.defaultInterpreterPath": "backend/.venv/bin/python",
  "[python]": { "editor.defaultFormatter": "charliermarsh.ruff" },
  "[typescript]": { "editor.defaultFormatter": "esbenp.prettier-vscode" },
  "[typescriptreact]": { "editor.defaultFormatter": "esbenp.prettier-vscode" },
  "typescript.tsdk": "frontend/node_modules/typescript/lib"
}
```
