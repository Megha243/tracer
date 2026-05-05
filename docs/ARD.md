# Architecture Decision Records — Tracer Issue Tracker

| Field | Value |
|-------|-------|
| **Document ID** | ARD-001 |
| **Version** | 1.0 |
| **Author(s)** | Tracer Team |
| **Date** | 2026-05-05 |
| **Status** | Accepted |
| **Audience** | Architects, Tech Leads, Developers |

---

## Convention

- Records are immutable once accepted. To change a decision, create a new ADR that supersedes the old one.
- Status lifecycle: Proposed → Accepted → Deprecated/Superseded
- Tone is factual and neutral — document the reasoning, not advocacy.

---

## Index

| ID | Title | Status | Date |
|----|-------|--------|------|
| ADR-0001 | Use FastAPI as backend framework | Accepted | 2026-04-24 |
| ADR-0002 | JWT authentication via HttpOnly cookies | Accepted | 2026-05-04 |
| ADR-0003 | Use PostgreSQL for transactional storage | Accepted | 2026-04-24 |
| ADR-0004 | React SPA with Vite build toolchain | Accepted | 2026-04-24 |
| ADR-0005 | Deploy to AWS (EB + S3 + CloudFront) | Accepted | 2026-05-04 |
| ADR-0006 | Redis for response caching and rate limiting | Accepted | 2026-05-04 |

---

## ADR-0001: Use FastAPI as Backend Framework

| Field | Value |
|-------|-------|
| **Status** | Accepted |
| **Date** | 2026-04-24 |
| **Author(s)** | Tracer Team |
| **Reviewers** | Anshul Sharma |

### Context

The team needed to select a Python web framework for the backend API. The project has a two-week timeline, requires async database access for PostgreSQL, and needs auto-generated API documentation for frontend integration. The team has mixed experience levels (3–5 developers).

Earlier discussions considered Django REST Framework, but the team had already scaffolded the project with FastAPI before the formal decision was documented.

### Problem Statement

Which Python web framework should be used for the Tracer backend API?

### Options Considered

#### Option A: Django REST Framework (DRF)

**Pros:**
- Mature ecosystem with batteries-included (admin, ORM, auth)
- Large community, extensive documentation
- Built-in session management and CSRF

**Cons:**
- Synchronous by default; async support is bolted-on and inconsistent
- Heavier framework weight for a focused API project
- Slower request handling compared to ASGI frameworks
- Team would need to learn DRF serializer patterns

#### Option B: FastAPI

**Pros:**
- Async-first (native `async/await` with ASGI)
- Automatic OpenAPI/Swagger documentation from type hints
- Pydantic integration for request/response validation
- High performance (Starlette-based)
- Dependency injection system simplifies auth and DB session management
- Smaller learning curve for developers familiar with type hints

**Cons:**
- Smaller ecosystem than Django (no built-in admin, ORM)
- Requires choosing and integrating ORM separately (SQLAlchemy)
- Less opinionated — more architectural decisions needed upfront

#### Option C: Flask + Flask-RESTful

**Pros:**
- Minimal, easy to learn
- Flexible and unopinionated

**Cons:**
- No native async support
- No built-in validation (need marshmallow/flask-pydantic)
- No auto-generated API docs without extensions
- More boilerplate for a structured API project

### Decision

**Use FastAPI** as the backend framework.

### Rationale

1. **Async requirement**: PostgreSQL access via `asyncpg` requires an async framework. FastAPI handles this natively.
2. **Auto-documentation**: The frontend team benefits from live Swagger UI during development — no need to maintain separate API docs.
3. **Type safety**: Pydantic schemas catch validation errors at the boundary, reducing bugs.
4. **Performance**: For a small team with limited infrastructure, per-request performance matters.
5. **Existing scaffold**: The team had already begun work with FastAPI; switching would waste sprint time.
6. **Two-week timeline**: FastAPI's concise syntax means less boilerplate and faster feature delivery.

### Trade-offs

- No built-in admin panel (acceptable — this is an API-only backend)
- Must configure SQLAlchemy + Alembic manually (one-time setup cost)
- Less institutional knowledge compared to Django in some organizations

### Consequences

- SQLAlchemy 2.0 (async) is used as the ORM
- Alembic manages database migrations
- Pydantic models define all API contracts
- No Django admin available — all management via API or direct DB access
- Team must understand async/await patterns

### Stakeholders

- Anshul Sharma (Tech Lead) — approved
- Full development team — consulted

### References

- [FastAPI Documentation](https://fastapi.tiangolo.com/)
- [Starlette Framework](https://www.starlette.io/)
- CLAUDE.md — Framework decision entry (2026-04-24)

---

## ADR-0002: JWT Authentication via HttpOnly Cookies

| Field | Value |
|-------|-------|
| **Status** | Accepted |
| **Date** | 2026-05-04 |
| **Author(s)** | Tracer Team |
| **Reviewers** | Anshul Sharma |

### Context

The application needs stateless authentication for a decoupled SPA + API architecture. The SPA is served from a different origin during development (Vite on :5173, API on :8000) but same-origin in production (CloudFront proxies both). Security requirements include protection against XSS-based token theft and CSRF attacks.

### Problem Statement

How should JWT tokens be stored and transmitted between the React SPA and FastAPI backend?

### Options Considered

#### Option A: localStorage + Authorization Header

**Pros:**
- Simple implementation
- No CSRF concerns (no cookies)
- Works trivially with multiple API origins

**Cons:**
- Tokens accessible to any JavaScript (XSS → full token theft)
- No automatic transmission (must manually attach to every request)
- Refresh token in localStorage is a high-severity vulnerability

#### Option B: HttpOnly Cookies + CSRF Protection

**Pros:**
- Tokens inaccessible to JavaScript (XSS cannot steal them)
- Automatic transmission by browser on same-origin requests
- Refresh token has restricted path (`/api/v1/auth`) — only sent on refresh calls
- Industry best practice for SPA authentication

**Cons:**
- Requires CSRF protection (additional middleware)
- Cookie configuration complexity (SameSite, Secure, Domain, Path)
- Slightly more complex client code (interceptors for CSRF header)

#### Option C: Session-based Authentication (server-side sessions)

**Pros:**
- Simple to implement with framework support
- Easy session invalidation

**Cons:**
- Requires server-side session storage (Redis/DB)
- Not truly stateless — harder to scale horizontally
- Conflicts with the JWT-based architecture already chosen
- More infrastructure dependency

### Decision

**Use HttpOnly cookies for JWT storage** with double-submit cookie CSRF protection.

### Rationale

1. **Security**: HttpOnly cookies prevent XSS-based token theft — the single most important security property for a token storage mechanism.
2. **Refresh token isolation**: Setting `Path=/api/v1/auth` on the refresh cookie means it's only sent on refresh/logout calls, reducing exposure surface.
3. **CSRF mitigation**: Double-submit cookie pattern (server sets `csrf_token` cookie, client reads it and sends as `X-CSRF-Token` header) is simple and effective with SameSite=Lax.
4. **Browser compatibility**: SameSite=Lax + Secure covers all modern browsers. The `logged_in=1` non-HttpOnly cookie serves as a session hint for the SPA without exposing tokens.
5. **Production simplicity**: In production, both SPA and API are behind the same CloudFront distribution, making cookies first-party and SameSite trivial.

### Trade-offs

- CSRF middleware adds ~1ms per state-changing request (negligible)
- Development requires CORS configuration with `credentials: true`
- Cannot easily share auth with third-party JavaScript (acceptable — not a requirement)
- Logout requires server-side revocation (we store token hashes anyway for rotation)

### Consequences

- `security.py` provides `set_auth_cookies()` / `clear_auth_cookies()` helpers
- CSRF middleware (`csrf.py`) validates `X-CSRF-Token` on POST/PUT/PATCH/DELETE
- Frontend Axios instance configured with `withCredentials: true`
- Frontend has a request interceptor that reads `csrf_token` cookie and attaches as header
- Exempt paths (login, register, refresh, etc.) are configured in CSRF middleware
- Token rotation: each refresh revokes the old token and issues a new pair

### Stakeholders

- Tracer Team — implemented
- Anshul Sharma — reviewed

### References

- OWASP: [Cross-Site Request Forgery Prevention](https://cheatsheetseries.owasp.org/cheatsheets/Cross-Site_Request_Forgery_Prevention_Cheat_Sheet.html)
- OWASP: [JSON Web Token for Java Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/JSON_Web_Token_for_Java_Cheat_Sheet.html)
- ADR-0001 (FastAPI framework selection)

---

## ADR-0003: Use PostgreSQL for Transactional Storage

| Field | Value |
|-------|-------|
| **Status** | Accepted |
| **Date** | 2026-04-24 |
| **Author(s)** | Tracer Team |
| **Reviewers** | Anshul Sharma |

### Context

The application stores relational data (users, projects, issues, comments) with foreign key relationships, uniqueness constraints, and transactional requirements. The system needs a production database that supports concurrent access, ACID transactions, and efficient indexed queries. A local development alternative is also needed for running tests without external dependencies.

### Problem Statement

Which database system should be used for production storage, and what strategy should be used for testing?

### Options Considered

#### Option A: PostgreSQL (production) + SQLite (testing)

**Pros:**
- PostgreSQL: battle-tested RDBMS with full ACID, rich indexing, JSON support
- SQLite for tests: zero-config, in-memory mode for fast test execution
- Async driver available (`asyncpg` for Postgres, `aiosqlite` for SQLite)
- Managed hosting available (AWS RDS, Render)

**Cons:**
- Two different databases means potential behavior differences
- SQLite doesn't support all Postgres features (e.g., partial indexes)
- Need to write portable SQL/ORM code

#### Option B: PostgreSQL Only (production + testing)

**Pros:**
- Identical behavior in tests and production
- Can test Postgres-specific features

**Cons:**
- Requires running Postgres for CI (Docker service or hosted)
- Slower test execution (network + disk I/O)
- More CI infrastructure complexity

#### Option C: MongoDB

**Pros:**
- Flexible schema, easy to start
- Native JSON storage

**Cons:**
- No foreign key enforcement — data integrity relies on application code
- Transaction support is more limited and complex
- Weaker ecosystem for Python async ORMs
- The data model is clearly relational (users→projects→issues→comments)

### Decision

**Use PostgreSQL for production** with SQLite in-memory for test suites.

### Rationale

1. **Relational data model**: The domain has clear entities with foreign keys, uniqueness constraints, and cascading deletes. PostgreSQL enforces these at the database level.
2. **Async support**: `asyncpg` provides excellent performance with FastAPI's async handlers.
3. **Managed hosting**: AWS RDS and Render both offer managed PostgreSQL with automated backups.
4. **Test speed**: SQLite in-memory tests run in < 5 seconds with no external dependencies, enabling fast CI feedback.
5. **ORM portability**: SQLAlchemy 2.0 abstracts most differences between PostgreSQL and SQLite. Our schema uses portable types (VARCHAR, INTEGER, TEXT, BOOLEAN, TIMESTAMP).
6. **Team familiarity**: All team members have PostgreSQL experience.

### Trade-offs

- Tests may miss Postgres-specific edge cases (mitigated by keeping queries standard)
- Cannot use Postgres-specific features like `JSONB`, `ARRAY`, or `LISTEN/NOTIFY` (acceptable for MVP scope)
- `CHAR(36)` UUIDs instead of native `UUID` type (for SQLite compatibility)

### Consequences

- `database.py` normalizes connection strings to `postgresql+asyncpg://` for production
- Tests use `aiosqlite` with `sqlite+aiosqlite://` (in-memory)
- Alembic migrations target PostgreSQL dialect but remain portable
- Connection pooling configured: `pool_size=5`, `max_overflow=10`, `pool_recycle=1800`
- UUID primary keys stored as `CHAR(36)` (custom `GUID` type adapter)
- CI runs tests with SQLite (no database service required)

### Stakeholders

- Tracer Team — implemented
- Anshul Sharma — approved

### References

- [SQLAlchemy Async Documentation](https://docs.sqlalchemy.org/en/20/orm/extensions/asyncio.html)
- [asyncpg Performance Benchmarks](https://github.com/MagicStack/asyncpg)
- ADR-0001 (FastAPI — requires async database driver)

---

## ADR-0004: React SPA with Vite Build Toolchain

| Field | Value |
|-------|-------|
| **Status** | Accepted |
| **Date** | 2026-04-24 |
| **Author(s)** | Tracer Team |
| **Reviewers** | Anshul Sharma |

### Context

The frontend needs to be a modern, interactive web application with client-side routing, optimistic UI updates, and responsive design. It must integrate with the FastAPI backend via REST API calls and handle JWT-based authentication. The team has 2 weeks to deliver a working product.

### Problem Statement

Which frontend framework and build toolchain should be used for the Tracer SPA?

### Options Considered

#### Option A: React + Vite + TypeScript

**Pros:**
- React 19: stable, widely known, strong ecosystem
- Vite: fast HMR (< 50ms), native ESM, optimized production builds
- TypeScript: compile-time type safety, better IDE support
- Rich library ecosystem (@tanstack/react-query, react-router-dom, axios)
- Easy to find developers with React experience

**Cons:**
- No built-in state management (need to choose: Context, Zustand, React Query)
- JSX/TSX can be verbose for simple views
- React 19 is relatively new (but stable)

#### Option B: Vue 3 + Vite + TypeScript

**Pros:**
- Composition API is elegant and concise
- Single File Components keep template/logic/style together
- Vue Router and Pinia are official, well-integrated

**Cons:**
- Smaller ecosystem than React for complex UI patterns
- Fewer team members have Vue experience
- Less mature TypeScript integration historically

#### Option C: Next.js (React + SSR)

**Pros:**
- Built-in SSR/SSG for SEO and performance
- File-based routing
- API routes for BFF pattern

**Cons:**
- Overkill for a SPA behind authentication (no SEO needed)
- Server-side rendering adds deployment complexity
- Conflicts with the static S3/CloudFront hosting strategy
- Heavier framework with more conventions to learn

### Decision

**Use React 19 with Vite 8 and TypeScript** as a client-side SPA.

### Rationale

1. **Team expertise**: Most team members have React experience, reducing ramp-up time.
2. **SPA architecture**: The app is entirely behind authentication — no SEO requirements, so SSR/SSG adds no value.
3. **Vite performance**: Sub-second HMR and fast builds improve developer experience significantly.
4. **TypeScript**: Catches API contract mismatches at compile time (matching Pydantic schemas).
5. **Static deployment**: A pure SPA builds to static files that deploy trivially to S3/CloudFront.
6. **Library ecosystem**: @tanstack/react-query v5 provides excellent server-state management with optimistic updates — critical for the Kanban board UX.

### Trade-offs

- No SSR means slightly slower first contentful paint (mitigated by code splitting + CDN)
- Need to choose and integrate multiple libraries (React Query, Router, Axios)
- Bundle size management requires attention (lazy routes mitigate this)

### Consequences

- Frontend builds to `dist/` as static HTML/JS/CSS
- Code splitting via `React.lazy()` for route-level chunks
- @tanstack/react-query manages server state, caching, and background refetching
- Axios with interceptors handles auth cookies and CSRF headers
- Vitest + Testing Library + MSW for testing
- `react-window` used for virtualized lists (performance optimization)
- Deployed as static assets to S3, served via CloudFront CDN

### Stakeholders

- Tracer Team — implemented
- Anshul Sharma — approved

### References

- [React 19 Release Notes](https://react.dev/blog)
- [Vite Documentation](https://vitejs.dev/)
- [TanStack Query v5](https://tanstack.com/query/latest)
- ADR-0005 (AWS deployment — S3/CloudFront for static hosting)

---

## ADR-0005: Deploy to AWS (Elastic Beanstalk + S3 + CloudFront)

| Field | Value |
|-------|-------|
| **Status** | Accepted |
| **Date** | 2026-05-04 |
| **Author(s)** | Tracer Team |
| **Reviewers** | Anshul Sharma |

### Context

The application needs a production deployment target that supports: a containerized Python API, static SPA hosting, managed PostgreSQL, and CDN distribution. The deployment must integrate with GitLab CI for automated pipelines. The team has limited DevOps experience and prefers managed services to reduce operational burden.

### Problem Statement

Which cloud platform and service combination should host the Tracer production deployment?

### Options Considered

#### Option A: AWS (Elastic Beanstalk + S3 + CloudFront + RDS)

**Pros:**
- Elastic Beanstalk: managed Docker hosting with auto-scaling, health monitoring
- S3 + CloudFront: zero-maintenance static hosting with global CDN
- RDS PostgreSQL: managed database with automated backups, failover
- Single CloudFront distribution can proxy both SPA and API (no CORS in prod)
- Mature platform with extensive documentation

**Cons:**
- AWS pricing can be complex
- Elastic Beanstalk has a learning curve for Docker deployments
- Requires IAM configuration and security group management

#### Option B: Render (Docker) + Netlify (SPA)

**Pros:**
- Very simple deployment (git push → deploy)
- Free tier available for development
- No infrastructure management

**Cons:**
- Render free tier has cold starts (30s+ on first request)
- Separate domains for API and SPA (CORS required)
- Less control over infrastructure
- No managed database connection pooling
- Limited geographic distribution

#### Option C: AWS ECS Fargate + S3 + CloudFront

**Pros:**
- More control than Elastic Beanstalk
- True container orchestration
- Better suited for microservices

**Cons:**
- Significantly more complex to configure (task definitions, services, ALB)
- Overkill for a single-service application
- Higher operational overhead for the team's experience level

#### Option D: Vercel (Frontend) + Railway (Backend)

**Pros:**
- Developer-friendly PaaS
- Automatic deployments from Git

**Cons:**
- Vercel optimized for Next.js/SSR, not plain SPAs
- Railway pricing can escalate
- Less mature for production workloads

### Decision

**Deploy to AWS using Elastic Beanstalk (API), S3 + CloudFront (SPA), and RDS (PostgreSQL).**

### Rationale

1. **Unified CDN**: A single CloudFront distribution serves both the SPA (S3 origin) and API (EB origin), eliminating CORS in production and enabling same-origin cookies.
2. **Managed services**: EB handles container orchestration, health checks, and auto-scaling. RDS handles database backups and maintenance.
3. **Docker support**: EB natively runs Docker containers, matching our local development and CI build workflow.
4. **CI integration**: GitLab CI can deploy via AWS CLI (S3 sync, EB create-application-version), well-documented patterns.
5. **Cost-effective**: For the expected traffic (< 100 concurrent users), a single `t3.small` EB instance + `db.t3.micro` RDS is within budget.
6. **Production readiness**: Unlike free-tier PaaS options, AWS provides consistent performance without cold starts.

### Trade-offs

- More initial setup compared to PaaS (Render/Netlify)
- Requires AWS account management, IAM roles, and security groups
- Cost is non-zero even at low traffic (estimated $30-50/month for minimal setup)
- Team needs basic AWS CLI and IAM knowledge

### Consequences

- Backend Docker image pushed to DockerHub via Kaniko in CI
- EB deployment via `Dockerrun.aws.json` v1 format
- Frontend built in CI, synced to S3 bucket, CloudFront cache invalidated
- RDS PostgreSQL instance in same VPC as EB
- CloudFront behaviors: `/api/*` → EB origin, `/*` → S3 origin
- `backend-migrate` CI job runs Alembic after API deploy
- Deployed URLs available via CloudFront distribution domains
- Environment variables managed via EB environment configuration

### Stakeholders

- Tracer Team — implemented
- Anshul Sharma — approved infrastructure budget

### References

- [AWS Elastic Beanstalk Docker Platform](https://docs.aws.amazon.com/elasticbeanstalk/latest/dg/create_deploy_docker.html)
- [CloudFront with Multiple Origins](https://docs.aws.amazon.com/AmazonCloudFront/latest/DeveloperGuide/DownloadDistS3AndCustomOrigins.html)
- `.gitlab-ci.yml` — deployment jobs

---

## ADR-0006: Redis for Response Caching and Rate Limiting

| Field | Value |
|-------|-------|
| **Status** | Accepted |
| **Date** | 2026-05-04 |
| **Author(s)** | Tracer Team |
| **Reviewers** | Anshul Sharma |

### Context

The application has two requirements that benefit from a fast, shared key-value store:

1. **Response caching**: The issue list endpoint is frequently called by multiple users viewing the same project board. Caching reduces database load and improves response times.
2. **Rate limiting**: Authentication endpoints (login, register, refresh) need per-user/IP rate limiting to prevent brute-force attacks and abuse.

Both requirements need a storage backend that persists across requests and, in a multi-instance deployment, is shared across API instances.

### Problem Statement

What storage mechanism should be used for response caching and rate limiting?

### Options Considered

#### Option A: Redis (with in-memory fallback)

**Pros:**
- Sub-millisecond reads/writes
- Pattern-based key deletion (`KEYS tracer:issues:*` or SCAN)
- TTL support built-in (automatic expiration)
- Shared across multiple API instances
- `slowapi` library has native Redis backend
- Well-supported on AWS (ElastiCache)
- Graceful degradation: can fall back to in-memory if Redis unavailable

**Cons:**
- Additional infrastructure component
- Single point of failure (if not clustered)
- Additional cost ($15-30/month for managed Redis)

#### Option B: In-Memory Only (per-process)

**Pros:**
- Zero infrastructure
- No network latency
- Simplest implementation

**Cons:**
- Not shared across instances (each API process has its own cache)
- Lost on restart
- Rate limiting ineffective with multiple processes/instances
- Memory growth unbounded without careful eviction

#### Option C: Database-backed Cache (PostgreSQL)

**Pros:**
- No additional infrastructure
- Shared across instances
- Persistent

**Cons:**
- Database queries for every cache check (defeats the purpose)
- Additional write load on the primary database
- Slower than Redis by orders of magnitude for this use case
- Complicates schema with cache tables

### Decision

**Use Redis** for both response caching and rate limiting, **with graceful fallback to in-memory** when Redis is unavailable (local development, Redis downtime).

### Rationale

1. **Performance**: Redis provides < 1ms response for cache hits, reducing issue list latency from ~200ms (DB) to ~50ms (cached).
2. **Shared state**: In a multi-instance EB deployment, rate limits and cache must be consistent across instances. Redis provides this naturally.
3. **TTL management**: Redis handles automatic key expiration — no need for background cleanup jobs.
4. **Pattern invalidation**: When an issue is created/updated/deleted, `cache_invalidate("tracer:issues:*")` clears all cached list variations.
5. **Graceful degradation**: The cache layer is designed as best-effort. If Redis is down, the system falls back to cache miss (queries DB directly). Rate limiting falls back to per-process in-memory.
6. **Operational simplicity**: AWS ElastiCache provides managed Redis with automatic failover.

### Trade-offs

- Additional infrastructure component and cost
- Cache invalidation complexity (must invalidate on all write operations)
- 30-second TTL means slightly stale data is possible (acceptable for issue lists)
- In-memory fallback means rate limiting is less effective in development (acceptable)

### Consequences

- `cache.py` provides `cache_get()`, `cache_set()`, `cache_invalidate()` functions
- Cache keys use SHA-256 of query parameters for deterministic, collision-free keys
- Issue list cache TTL: 30 seconds
- All issue write operations call `cache_invalidate("tracer:issues:*")`
- `rate_limit.py` configures slowapi with Redis storage (or in-memory fallback)
- `REDIS_URL` environment variable controls connection (empty = in-memory mode)
- No hard dependency on Redis — system operates correctly without it

### Stakeholders

- Tracer Team — implemented
- Anshul Sharma — approved

### References

- [Redis as Cache Pattern](https://redis.io/docs/manual/patterns/caching/)
- [slowapi Rate Limiter](https://github.com/laurentS/slowapi)
- ADR-0005 (AWS deployment — ElastiCache for managed Redis)
