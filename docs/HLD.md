# High-Level Design — Tracer Issue Tracker

| Field | Value |
|-------|-------|
| **Document ID** | HLD-001 |
| **Version** | 1.0 |
| **Author(s)** | Tracer Team |
| **Date** | 2026-05-05 |
| **Status** | Accepted |
| **Audience** | Architects, Tech Leads, Stakeholders |

---

## Executive Summary

Tracer is a lightweight, self-hosted issue tracking platform designed for small-to-medium development teams. It provides project-based issue management with Kanban boards, threaded comments, tag-based organization, and team collaboration via invitations. The system is deployed as a decoupled SPA + API architecture on AWS, supporting horizontal scaling and secure multi-tenant access through JWT-based authentication.

---

## Goals and Non-Goals

### Goals

- Provide a minimal, fast issue tracker with CRUD operations, comments, and filters
- Support team collaboration through projects, member management, and invitations
- Deliver secure authentication with email verification and password reset flows
- Enable Kanban-style workflow management with drag-and-drop status transitions
- Deploy with CI/CD automation for rapid iteration

### Non-Goals

- Real-time collaboration (WebSocket push notifications) — out of scope for MVP
- Mobile native applications — web-responsive only
- Enterprise features (audit logs, SAML/SSO, custom workflows)
- File attachments or media uploads
- Time tracking or sprint planning

---

## System Context Diagram

```mermaid
C4Context
    title System Context — Tracer Issue Tracker

    Person(user, "Team Member", "Manages issues, comments, and projects")
    Person(admin, "Project Owner", "Creates projects, manages members")

    System(tracer, "Tracer", "Issue tracking platform with project boards")

    System_Ext(smtp, "SMTP Server", "Sends verification & invitation emails")
    System_Ext(redis, "Redis", "Response caching & rate limiting")
    System_Ext(cloudfront, "AWS CloudFront", "CDN for SPA and API")

    Rel(user, tracer, "Uses", "HTTPS")
    Rel(admin, tracer, "Manages", "HTTPS")
    Rel(tracer, smtp, "Sends emails", "SMTP/TLS")
    Rel(tracer, redis, "Caches & rate limits", "TCP")
    Rel(cloudfront, tracer, "Proxies", "HTTPS")
```

---

## Architecture Flow Diagram

```
┌─────────────────────────────────────────────────────────────────┐
│                        Browser / Client                          │
│                React 19 SPA (Vite + TypeScript)                  │
│          Axios (REST) · HttpOnly Cookies · CSRF Token            │
└───────────────────────────┬─────────────────────────────────────┘
                            │ HTTPS (port 443)
┌───────────────────────────▼─────────────────────────────────────┐
│               AWS CloudFront — CDN / Reverse Proxy               │
│         SSL Termination · Caching · Geographic Distribution      │
│                                                                  │
│  /api/v1/auth/*       → Backend API (FastAPI)                    │
│  /api/v1/issues/*     → Backend API (FastAPI)                    │
│  /api/v1/projects/*   → Backend API (FastAPI)                    │
│  /api/v1/users/*      → Backend API (FastAPI)                    │
│  /api/v1/invitations/* → Backend API (FastAPI)                   │
│  /*                   → Frontend (S3 Static Assets)              │
└────────────┬────────────────────────────────┬───────────────────┘
             │                                │
┌────────────▼──────────────┐    ┌────────────▼───────────────────┐
│  S3 Bucket (Static SPA)   │    │  Elastic Beanstalk (Docker)    │
│                            │    │  FastAPI Backend — Port 8000   │
│  - index.html              │    │                                │
│  - JS/CSS bundles          │    │  Middleware Stack:             │
│  - Lazy-loaded chunks      │    │  ├── ProxyHeaders             │
│  - _redirects (SPA routing)│    │  ├── CORS                     │
│                            │    │  ├── CSRF (double-submit)      │
└────────────────────────────┘    │  ├── Request-ID               │
                                  │  ├── GZip                      │
                                  │  └── Rate Limiter (slowapi)    │
                                  │                                │
                                  │  API Routers:                  │
                                  │  ├── /auth   (register, login, │
                                  │  │    refresh, logout, verify,  │
                                  │  │    forgot/reset password)    │
                                  │  ├── /issues (CRUD, filters,   │
                                  │  │    pagination, sorting)      │
                                  │  ├── /issues/:id/comments      │
                                  │  │    (threaded, nested)        │
                                  │  ├── /projects (CRUD, members, │
                                  │  │    pins, tags, invitations)  │
                                  │  └── /users  (profile, list,   │
                                  │       change password)          │
                                  │                                │
                                  │  Service Layer → Repository    │
                                  │  Layer → SQLAlchemy (async)    │
                                  └──────┬──────────────┬──────────┘
                                         │              │
                          ┌──────────────▼──┐    ┌──────▼──────────┐
                          │  Redis (6379)    │    │  SMTP Server    │
                          │                 │    │                 │
                          │  - Response     │    │  - Verification │
                          │    cache (30s)  │    │    emails       │
                          │  - Rate limit   │    │  - Password     │
                          │    counters     │    │    reset        │
                          │  - Pattern-     │    │  - Project      │
                          │    based        │    │    invitations  │
                          │    invalidation │    │                 │
                          └─────────────────┘    └─────────────────┘
                                         │
┌────────────────────────────────────────▼────────────────────────┐
│                  PostgreSQL / RDS (port 5432)                    │
│                    asyncpg · Connection Pool                     │
│                                                                  │
│  users                    issues                 comments         │
│  ├── id (UUID)            ├── id (INT)           ├── id          │
│  ├── email                ├── title              ├── body         │
│  ├── username             ├── description        ├── issue_id FK  │
│  ├── hashed_password      ├── status             ├── author_id FK │
│  ├── is_active            ├── priority           └── parent_id FK │
│  ├── is_verified          ├── assignee_id FK                     │
│  └── role                 ├── created_by FK      tags             │
│                           └── project_id FK      ├── id           │
│  projects                                        ├── name         │
│  ├── id (INT)             project_members        └── issue_id FK  │
│  ├── title                ├── project_id FK                      │
│  ├── description          └── user_id FK         refresh_tokens   │
│  └── created_by FK                               ├── token_hash   │
│                           pinned_projects        ├── user_id FK   │
│  project_tags             ├── user_id FK         └── revoked      │
│  ├── project_id FK        └── project_id FK                      │
│  └── name (UNIQUE/proj)                          email_tokens     │
│                           project_invitations    ├── token_hash   │
│                           ├── token (UNIQUE)     ├── token_type   │
│                           ├── invitee_email      └── user_id FK   │
│                           └── status                             │
└──────────────────────────────────────────────────────────────────┘
```

---

## Component Overview

```mermaid
C4Container
    title Container Diagram — Tracer

    Person(user, "User", "Browser")

    Container(spa, "Frontend SPA", "React 19 + TypeScript + Vite", "Single-page app with routing, state management, and API integration")
    Container(api, "Backend API", "FastAPI + SQLAlchemy", "REST API with JWT auth, business logic, and data access")
    ContainerDb(db, "PostgreSQL", "Database", "Stores users, projects, issues, comments, tokens")
    Container(cache, "Redis", "Cache", "Response cache (30s TTL) and rate limit counters")
    System_Ext(smtp, "SMTP", "Email delivery")
    System_Ext(cdn, "CloudFront", "CDN")

    Rel(user, cdn, "HTTPS")
    Rel(cdn, spa, "Serves static assets")
    Rel(cdn, api, "Proxies /api/*")
    Rel(spa, api, "REST API calls", "HTTPS + HttpOnly cookies")
    Rel(api, db, "Async queries", "asyncpg")
    Rel(api, cache, "Cache get/set/invalidate", "TCP")
    Rel(api, smtp, "Send emails", "SMTP/TLS")
```

### Component Responsibilities

| Component | Responsibility |
|-----------|---------------|
| **Frontend SPA** | UI rendering, client-side routing, form validation, optimistic updates, auth state management |
| **Backend API** | Authentication, authorization, business logic, data validation, database access, email dispatch |
| **PostgreSQL** | Persistent storage for all domain entities and tokens |
| **Redis** | Response caching (issue lists), rate limit counters, session-adjacent data |
| **CloudFront** | CDN for static assets + reverse proxy for API (single domain, no CORS in prod) |
| **SMTP** | Transactional emails (verification, password reset, invitations) |

---

## Data Flow

### Authentication Flow

```mermaid
sequenceDiagram
    participant U as Browser
    participant S as SPA
    participant A as API
    participant D as Database

    U->>S: Submit login form
    S->>A: POST /api/v1/auth/login {email, password}
    A->>D: Lookup user by email
    D-->>A: User record
    A->>A: Verify bcrypt hash
    A->>D: Store refresh token hash
    A-->>S: Set-Cookie (access + refresh + csrf + logged_in)
    S-->>U: Redirect to dashboard
```

### Issue Creation Flow

```mermaid
sequenceDiagram
    participant U as Browser
    participant S as SPA
    participant A as API
    participant D as Database
    participant C as Redis

    U->>S: Fill issue form + submit
    S->>A: POST /api/v1/issues {title, desc, status, priority, assignee_id, tags}
    A->>A: Validate JWT (cookie)
    A->>D: INSERT issue + tags
    D-->>A: Created issue
    A->>C: Invalidate issue list cache
    A-->>S: 201 {issue}
    S-->>U: Navigate to issue detail
```

### End-to-End Application Flow

```mermaid
flowchart TD
    %% Entry Points
    Start([User Opens App]) --> CheckAuth{Logged in?}

    %% Auth Flow
    CheckAuth -- No --> LoginPage[Login / Register Page]
    LoginPage --> Register[POST /auth/register]
    LoginPage --> Login[POST /auth/login]
    Register --> VerifyEmail[Email Verification]
    VerifyEmail --> Login
    Login --> SetCookies[Set HttpOnly Cookies]
    SetCookies --> Dashboard

    CheckAuth -- Yes --> Dashboard[Dashboard / Home]

    %% Main Navigation
    Dashboard --> Projects[Projects List]
    Dashboard --> IssueList[Issues List]
    Dashboard --> Profile[User Profile]
    Dashboard --> Board[Kanban Board]

    %% Project Flow
    Projects --> CreateProject[Create Project]
    Projects --> ProjectDetail[Project Detail]
    CreateProject --> InviteMembers[Invite Members via Email]
    InviteMembers --> SendInvitation[POST /projects/:id/invitations]
    SendInvitation --> InvitationEmail[SMTP → Invitation Email]
    ProjectDetail --> Board
    ProjectDetail --> ManageMembers[Manage Members]
    ProjectDetail --> ProjectSettings[Project Settings]

    %% Issue Flow
    Board --> CreateIssue[Create Issue]
    Board --> DragDrop[Drag & Drop Status Change]
    Board --> ViewIssue[View Issue Detail]
    IssueList --> CreateIssue
    IssueList --> FilterIssues[Filter / Search]
    IssueList --> ViewIssue

    CreateIssue --> ValidateIssue[Validate Fields + Tags]
    ValidateIssue --> SaveIssue[POST /issues]
    SaveIssue --> InvalidateCache[Invalidate Redis Cache]
    InvalidateCache --> UpdateBoard[Update Board UI]

    DragDrop --> StatusTransition{Valid Transition?}
    StatusTransition -- Yes --> PatchStatus[PATCH /issues/:id]
    StatusTransition -- No --> RejectDrag[Revert Card Position]
    PatchStatus --> InvalidateCache

    %% Issue Detail Flow
    ViewIssue --> EditIssue[Edit Issue]
    ViewIssue --> AddComment[Add Comment]
    ViewIssue --> ViewTags[View Tags]
    EditIssue --> PatchIssue[PATCH /issues/:id]
    PatchIssue --> InvalidateCache
    AddComment --> PostComment[POST /issues/:id/comments]
    PostComment --> CommentThread[Threaded Comments Display]

    %% Profile Flow
    Profile --> EditProfile[Edit Username]
    Profile --> ChangePassword[Change Password]
    ChangePassword --> RevokeAllSessions[Revoke All Sessions]

    %% Invitation Acceptance
    InvitationEmail --> AcceptLink[Invitee Clicks Accept Link]
    AcceptLink --> AcceptInvitation[POST /invitations/accept]
    AcceptInvitation --> JoinProject[Added to Project Members]

    %% Logout
    Dashboard --> Logout[POST /auth/logout]
    Logout --> ClearCookies[Clear HttpOnly Cookies]
    ClearCookies --> LoginPage

    %% Styling
    classDef api fill:#4a90d9,color:#fff,stroke:#2c5f8a
    classDef cache fill:#e74c3c,color:#fff,stroke:#c0392b
    classDef email fill:#27ae60,color:#fff,stroke:#1e8449
    classDef page fill:#8e44ad,color:#fff,stroke:#6c3483
    classDef decision fill:#f39c12,color:#fff,stroke:#d68910

    class Login,Register,SaveIssue,PatchStatus,PatchIssue,PostComment,AcceptInvitation,SendInvitation,Logout api
    class InvalidateCache cache
    class InvitationEmail,VerifyEmail email
    class Dashboard,Board,IssueList,Projects,Profile,ViewIssue,ProjectDetail page
    class CheckAuth,StatusTransition decision
```

### Request Lifecycle Flow

```mermaid
flowchart LR
    Client([Client Request]) --> CDN[CloudFront CDN]
    CDN --> |Static Assets| S3[(S3 Bucket)]
    CDN --> |/api/*| LB[Load Balancer]
    LB --> MW1[ProxyHeaders Middleware]
    MW1 --> MW2[CORS Middleware]
    MW2 --> MW3[CSRF Middleware]
    MW3 --> MW4[Request-ID Middleware]
    MW4 --> MW5[GZip Middleware]
    MW5 --> RL[Rate Limiter]
    RL --> |Exceeded| R429[429 Too Many Requests]
    RL --> |Allowed| Auth{Auth Required?}
    Auth --> |No| Handler[Route Handler]
    Auth --> |Yes| JWT[Decode JWT Cookie]
    JWT --> |Invalid| R401[401 Unauthorized]
    JWT --> |Valid| UserLookup[Fetch User from DB]
    UserLookup --> |Inactive| R403[403 Forbidden]
    UserLookup --> |Active| Handler
    Handler --> Cache{Cache Hit?}
    Cache --> |Hit| CacheResp[Return Cached Response]
    Cache --> |Miss| Service[Service Layer]
    Service --> Repo[Repository Layer]
    Repo --> DB[(PostgreSQL)]
    DB --> Repo
    Repo --> Service
    Service --> SetCache[Set Cache 30s TTL]
    SetCache --> Redis[(Redis)]
    Service --> Response([JSON Response])

    classDef middleware fill:#3498db,color:#fff
    classDef storage fill:#2ecc71,color:#fff
    classDef error fill:#e74c3c,color:#fff

    class MW1,MW2,MW3,MW4,MW5,RL middleware
    class DB,Redis,S3 storage
    class R429,R401,R403 error
```

---

## Technology Choices

| Layer | Choice | Justification |
|-------|--------|---------------|
| Backend Framework | FastAPI | Async-first, auto-generated OpenAPI docs, type-safe with Pydantic |
| ORM | SQLAlchemy 2.0 (async) | Mature, flexible, async support with asyncpg |
| Database | PostgreSQL | ACID compliance, JSON support, proven at scale |
| Migrations | Alembic | Industry standard for SQLAlchemy schema migrations |
| Auth | python-jose + bcrypt | Lightweight JWT handling without framework lock-in |
| Frontend | React 19 + TypeScript | Component model, strong typing, large ecosystem |
| Build Tool | Vite 8 | Fast HMR, native ESM, optimized production builds |
| State/Cache | @tanstack/react-query v5 | Server-state caching, optimistic updates, refetch policies |
| HTTP Client | Axios | Interceptors for auth refresh, cookie handling |
| Caching | Redis | Sub-millisecond reads, pattern-based invalidation |
| Rate Limiting | slowapi | Per-user/IP limiting, Redis or memory backend |
| CI/CD | GitLab CI | Integrated with repo, Docker builds via Kaniko |
| Hosting | AWS (EB + S3 + CloudFront + RDS) | Managed services, auto-scaling, global CDN |
| Containerization | Docker (multi-stage) | Reproducible builds, ~180MB runtime image |

---

## Scalability and Reliability

### Target SLAs

| Metric | Target |
|--------|--------|
| API response time (p95) | < 200ms |
| Availability | 99.5% |
| Concurrent users | 100+ (per instance) |

### Scaling Strategy

- **Horizontal API scaling**: Elastic Beanstalk auto-scales API instances behind ALB
- **Database**: RDS with read replicas if needed; connection pooling (pool_size=5, max_overflow=10)
- **Caching**: Redis reduces DB load for list queries (30s TTL, pattern-based invalidation on writes)
- **CDN**: CloudFront caches static assets globally; API cache headers for appropriate endpoints
- **Frontend**: Static SPA on S3 — infinitely scalable via CDN

### Reliability

- **Health checks**: `GET /health` for load balancer probing
- **Graceful degradation**: Redis failure falls back to cache miss (no hard dependency)
- **Token rotation**: Refresh tokens are single-use (rotate on each refresh call)
- **Rate limiting**: Protects against abuse on auth endpoints

---

## Security Model

### Authentication

- **JWT tokens** stored in HttpOnly, Secure cookies (not localStorage)
- **Dual-token system**: short-lived access (60min) + long-lived refresh (7 days)
- **Token rotation**: refresh tokens are single-use; old token revoked on refresh
- **CSRF protection**: double-submit cookie pattern on state-changing requests
- **Email verification**: required before login is allowed
- **Password policy**: min 8 chars, requires uppercase + lowercase + digit + special character

### Authorization

- **Role-based**: `owner` (full access) and `dev` (standard user)
- **Project-scoped**: members-only access to project resources
- **Resource-level**: issue edit/delete restricted to creator, assignee, or project owner
- **Comment ownership**: edit/delete only by author or project owner

### Data Boundaries

- Users can only see projects they belong to
- Issues are scoped to projects; listing requires membership
- Invitation tokens are single-use and email-bound
- Password reset tokens expire in 1 hour, single-use
- All secrets loaded from environment variables (never committed)

---

## Integration Points

| Integration | Protocol | Purpose |
|-------------|----------|---------|
| PostgreSQL (RDS) | TCP/5432 (asyncpg) | Primary data store |
| Redis (ElastiCache) | TCP/6379 | Response caching + rate limit storage |
| SMTP (configurable) | TCP/587 (TLS) | Email: verification, password reset, invitations |
| AWS S3 | HTTPS | Static frontend hosting |
| AWS CloudFront | HTTPS | CDN + reverse proxy |
| AWS Elastic Beanstalk | HTTPS | API hosting + auto-scaling |
| DockerHub | HTTPS | Container image registry |
| GitLab CI | HTTPS | CI/CD pipeline execution |

---

## Assumptions and Constraints

### Assumptions

- Team size is small (< 50 users per deployment)
- Single geographic region deployment is acceptable for MVP
- Email delivery is best-effort (no guaranteed delivery SLA)
- Users have modern browsers (ES2020+ support)
- PostgreSQL is the only supported production database

### Constraints

- Two-sprint timeline (2 weeks) for MVP delivery
- No budget for third-party SaaS integrations (Sentry, Datadog, etc.)
- Team of 3-5 developers with varying experience levels
- Must work with EPAM GitLab infrastructure

---

## Deployment URLs

| Environment | Component | URL |
|-------------|-----------|-----|
| Production | Frontend (SPA) | `https://dfcl7ni0z7odm.cloudfront.net` |
| Production | Backend API (via CloudFront) | `https://d1nxt5m8re9dsa.cloudfront.net/api/v1` |
| Production | Swagger Docs | `https://d1nxt5m8re9dsa.cloudfront.net/docs` |
| Local Dev | Frontend | `http://localhost:5173` |
| Local Dev | Backend | `http://localhost:8000` |

---

## CI/CD Pipeline

```mermaid
flowchart LR
    Push([Git Push]) --> Lint
    subgraph Lint
        FL[frontend-lint]
        BL[backend-lint]
    end
    Lint --> Test
    subgraph Test
        FT[frontend-test]
        BT[backend-test]
    end
    Test --> Build
    subgraph Build
        FB[frontend-build]
        BB[backend-build-image<br/>Kaniko → DockerHub]
    end
    Build --> Deploy
    subgraph Deploy
        BD[backend-deploy<br/>Elastic Beanstalk]
        FD[frontend-deploy<br/>S3 + CloudFront]
    end
```

**Pipeline Trigger**: Changes to `backend/**` or `frontend/**` on `dev` or `main` branches.

**Key Details:**
- Backend image built via Kaniko (no Docker-in-Docker), pushed to DockerHub
- Backend deployed as Dockerrun.aws.json pointing EB to the DockerHub image
- Frontend built with `VITE_API_BASE_URL` injected, synced to S3, CloudFront invalidated
- Migrations run automatically on container startup (EB cannot use CI runner for private VPC RDS)

---

## Open Questions and Risks

| # | Item | Type | Impact |
|---|------|------|--------|
| 1 | WebSocket support for real-time updates | Open Question | Would improve UX for collaborative editing |
| 2 | Redis single point of failure | Risk | Mitigated by graceful fallback to cache miss |
| 3 | Email deliverability | Risk | No retry queue; failed sends are logged but not retried |
| 4 | Database connection pool exhaustion | Risk | Mitigated by pool_size=5, max_overflow=10, pool_recycle=1800 |
| 5 | SMTP credentials in environment | Risk | Standard practice but requires secret management in prod |
| 6 | No automated backup strategy documented | Open Question | RDS automated backups need configuration |
| 7 | Single-region deployment | Limitation | Acceptable for MVP; multi-region adds complexity |
