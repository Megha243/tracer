# syntax=docker/dockerfile:1.7
# ---------------------------------------------------------------------------
# Tracer backend image — multi-stage, non-root, Python 3.13 slim base.
#
# Stage 1 (builder): install wheels into a throwaway venv so the runtime
# image stays free of build toolchains (gcc, dev headers, pip caches).
#
# Stage 2 (runtime): copy the venv only. Result is ~180 MB vs ~800 MB if
# we built straight on the full python image.
# ---------------------------------------------------------------------------

# ---------- Stage 1: builder ----------
FROM python:3.13-slim AS builder

# Fail fast on shell errors; prevent pip from caching wheels we'll discard
ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1 \
    PIP_DISABLE_PIP_VERSION_CHECK=1

# Build deps for native packages (bcrypt, cryptography, asyncpg wheels
# usually exist, but keep gcc around so a fresh requirements.txt bump
# doesn't brick the build on an obscure platform).
RUN apt-get update \
 && apt-get install -y --no-install-recommends build-essential \
 && rm -rf /var/lib/apt/lists/*

# Create an isolated venv so we can copy just /opt/venv into the runtime
RUN python -m venv /opt/venv
ENV PATH="/opt/venv/bin:$PATH"

WORKDIR /build
COPY requirements.txt ./
RUN pip install --upgrade pip \
 && pip install -r requirements.txt


# ---------- Stage 2: runtime ----------
FROM python:3.13-slim AS runtime

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PATH="/opt/venv/bin:$PATH"

# Minimal runtime libs only. libpq isn't strictly required (asyncpg is
# pure-Python + bundled libpq), but keeping it makes `psql`-style
# debugging easier if someone execs into the container.
RUN apt-get update \
 && apt-get install -y --no-install-recommends libpq5 curl \
 && rm -rf /var/lib/apt/lists/*

# Run as an unprivileged user. UID 10001 is the convention for app users
# in distroless/slim images; avoids clashing with system uids.
RUN groupadd --system --gid 10001 app \
 && useradd  --system --uid 10001 --gid app --home /app --shell /sbin/nologin app

# Bring in the built venv from stage 1
COPY --from=builder /opt/venv /opt/venv

WORKDIR /app
# Copy only what the runtime actually needs. Tests, alembic versions,
# and local .env stay out (see .dockerignore for the belt-and-braces).
COPY --chown=app:app app ./app
COPY --chown=app:app alembic ./alembic
COPY --chown=app:app alembic.ini ./alembic.ini

USER app

EXPOSE 8000

# Basic liveness probe — hits the OpenAPI docs endpoint since we don't
# (yet) have a dedicated /healthz. Swap this out once you add one.
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
    CMD curl -fsS http://localhost:8000/docs >/dev/null || exit 1

# Uvicorn with a single worker — scale out with the compose `deploy`
# block or by running multiple containers behind a load balancer rather
# than using --workers inside one container.
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]
