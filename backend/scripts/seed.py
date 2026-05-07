"""Seed script — populates the database with realistic test data.

Usage:
    cd backend
    python -m scripts.seed          # normal run (skips if >2 users exist)
    python -m scripts.seed --force  # truncates all tables and re-seeds
"""

# ruff: noqa: E501

from __future__ import annotations

import asyncio
import random
import sys
from datetime import UTC, datetime, timedelta
from uuid import uuid4

from sqlalchemy import text

from app.core.database import AsyncSessionLocal
from app.core.security import hash_password
from app.models.comment import Comment
from app.models.issue import Issue
from app.models.project import PinnedProject, Project, ProjectMember
from app.models.tag import ProjectTag, issue_tags
from app.models.user import User

# ---------------------------------------------------------------------------
# Test data
# ---------------------------------------------------------------------------

PASSWORD = "Test1234!"  # All seed users share this password
HASHED_PW = hash_password(PASSWORD)

USERS_DATA = [
    {"username": "alice_owner", "email": "alice@tracer.dev", "role": "owner"},
    {"username": "bob_dev", "email": "bob@tracer.dev", "role": "dev"},
    {"username": "charlie_dev", "email": "charlie@tracer.dev", "role": "dev"},
    {"username": "diana_dev", "email": "diana@tracer.dev", "role": "dev"},
    {"username": "eve_dev", "email": "eve@tracer.dev", "role": "dev"},
    {"username": "frank_dev", "email": "frank@tracer.dev", "role": "dev"},
    {"username": "grace_owner", "email": "grace@tracer.dev", "role": "owner"},
    {"username": "henry_dev", "email": "henry@tracer.dev", "role": "dev"},
    {"username": "ivy_dev", "email": "ivy@tracer.dev", "role": "dev"},
    {"username": "jake_dev", "email": "jake@tracer.dev", "role": "dev"},
    {"username": "karen_lead", "email": "karen@tracer.dev", "role": "owner"},
    {"username": "leo_dev", "email": "leo@tracer.dev", "role": "dev"},
    {"username": "maria_qa", "email": "maria@tracer.dev", "role": "dev"},
    {"username": "nick_dev", "email": "nick@tracer.dev", "role": "dev"},
    {"username": "olivia_design", "email": "olivia@tracer.dev", "role": "dev"},
    # Batch 2
    {"username": "peter_owner", "email": "peter@tracer.dev", "role": "owner"},
    {"username": "quinn_dev", "email": "quinn@tracer.dev", "role": "dev"},
    {"username": "rachel_dev", "email": "rachel@tracer.dev", "role": "dev"},
    {"username": "sam_dev", "email": "sam@tracer.dev", "role": "dev"},
    {"username": "tina_dev", "email": "tina@tracer.dev", "role": "dev"},
    {"username": "uma_dev", "email": "uma@tracer.dev", "role": "dev"},
    {"username": "victor_owner", "email": "victor@tracer.dev", "role": "owner"},
    {"username": "wendy_dev", "email": "wendy@tracer.dev", "role": "dev"},
    {"username": "xander_dev", "email": "xander@tracer.dev", "role": "dev"},
    {"username": "yara_dev", "email": "yara@tracer.dev", "role": "dev"},
    {"username": "zack_lead", "email": "zack@tracer.dev", "role": "owner"},
    {"username": "amber_dev", "email": "amber@tracer.dev", "role": "dev"},
    {"username": "brian_qa", "email": "brian@tracer.dev", "role": "dev"},
    {"username": "chloe_dev", "email": "chloe@tracer.dev", "role": "dev"},
    {"username": "derek_design", "email": "derek@tracer.dev", "role": "dev"},
    # Batch 3
    {"username": "elena_owner", "email": "elena@tracer.dev", "role": "owner"},
    {"username": "felix_dev", "email": "felix@tracer.dev", "role": "dev"},
    {"username": "gina_dev", "email": "gina@tracer.dev", "role": "dev"},
    {"username": "hassan_dev", "email": "hassan@tracer.dev", "role": "dev"},
    {"username": "iris_dev", "email": "iris@tracer.dev", "role": "dev"},
    {"username": "james_dev", "email": "james@tracer.dev", "role": "dev"},
    {"username": "kira_owner", "email": "kira@tracer.dev", "role": "owner"},
    {"username": "liam_dev", "email": "liam@tracer.dev", "role": "dev"},
    {"username": "maya_dev", "email": "maya@tracer.dev", "role": "dev"},
    {"username": "noah_dev", "email": "noah@tracer.dev", "role": "dev"},
    {"username": "priya_lead", "email": "priya@tracer.dev", "role": "owner"},
    {"username": "ryan_dev", "email": "ryan@tracer.dev", "role": "dev"},
    {"username": "sofia_qa", "email": "sofia@tracer.dev", "role": "dev"},
    {"username": "tom_dev", "email": "tom@tracer.dev", "role": "dev"},
    {"username": "uma_design", "email": "uma_d@tracer.dev", "role": "dev"},
]

PROJECTS_DATA = [
    {
        "title": "Tracer Core",
        "description": "Main issue tracker backend — FastAPI, SQLAlchemy, JWT auth, REST API",
    },
    {
        "title": "Tracer Frontend",
        "description": "React SPA — dashboard, kanban boards, filters, dark mode, responsive UI",
    },
    {
        "title": "Tracer Infra",
        "description": "AWS deployment (EB, RDS, S3/CloudFront), CI/CD pipelines, Docker, monitoring",
    },
    {
        "title": "Tracer Mobile",
        "description": "React Native companion app — push notifications, offline support, quick actions",
    },
    {
        "title": "Tracer Docs",
        "description": "Internal documentation site — API reference, architecture decisions, onboarding",
    },
    {
        "title": "Tracer Analytics",
        "description": "Metrics dashboard — team velocity, sprint burndown, SLA tracking, custom reports",
    },
    {
        "title": "Tracer Integrations",
        "description": "Third-party integrations — Slack, GitHub, Jira import, webhook system",
    },
    {
        "title": "Tracer Design System",
        "description": "Shared component library — tokens, components, patterns, Storybook",
    },
    # Batch 2
    {
        "title": "Tracer Auth Service",
        "description": "Dedicated authentication microservice — OAuth2, SSO, MFA, session management",
    },
    {
        "title": "Tracer Notifications",
        "description": "Real-time notification engine — WebSocket, email digests, push notifications",
    },
    {
        "title": "Tracer Scheduler",
        "description": "Background job scheduler — cron tasks, SLA checks, stale issue reminders",
    },
    {
        "title": "Tracer Search",
        "description": "Full-text search service — Elasticsearch integration, faceted filtering, suggestions",
    },
    {
        "title": "Tracer API Gateway",
        "description": "API gateway and rate limiter — request routing, throttling, API key management",
    },
    {
        "title": "Tracer Admin Panel",
        "description": "Internal admin dashboard — user management, system health, feature flags",
    },
    {
        "title": "Tracer E2E Tests",
        "description": "End-to-end test suite — Playwright, CI integration, visual regression, smoke tests",
    },
    {
        "title": "Tracer Performance",
        "description": "Performance optimization — load testing, caching strategies, query optimization",
    },
    # Batch 3
    {
        "title": "Tracer Billing",
        "description": "Subscription and billing — Stripe integration, usage metering, invoice generation",
    },
    {
        "title": "Tracer Audit Log",
        "description": "Compliance audit trail — event sourcing, immutable logs, export for SOC2",
    },
    {
        "title": "Tracer Workflow Engine",
        "description": "Customizable workflow automation — triggers, conditions, actions, approval chains",
    },
    {
        "title": "Tracer Data Pipeline",
        "description": "ETL and data processing — event streaming, analytics aggregation, data warehouse sync",
    },
    {
        "title": "Tracer Plugin SDK",
        "description": "Developer SDK for building plugins — hooks, API client, UI extension points",
    },
    {
        "title": "Tracer Localization",
        "description": "i18n and l10n — translation management, RTL support, locale-specific formatting",
    },
    {
        "title": "Tracer Security",
        "description": "Security hardening — pen test fixes, dependency scanning, OWASP compliance",
    },
    {
        "title": "Tracer Onboarding",
        "description": "New user onboarding flows — guided tours, sample projects, interactive tutorials",
    },
]

ISSUE_TITLES = [
    # Backend / Auth
    "JWT refresh token rotation not invalidating old tokens",
    "Implement OAuth2 social login (Google, GitHub)",
    "Add rate limiting to auth endpoints (10 req/min)",
    "Session cookie not set with SameSite=Lax on Safari",
    "Password reset token valid for too long (24h → 1h)",
    "CORS preflight fails on production deploy",
    "Add account lockout after 5 failed login attempts",
    "Implement API key auth for service-to-service calls",
    # Backend / Issues
    "Add pagination to issue list endpoint",
    "Optimize SQL queries — N+1 in issue list with tags",
    "Implement full-text search with pg_trgm ranking",
    "Add bulk status change for selected issues",
    "Issue assignee validation allows non-project members",
    "Add issue archiving (soft delete with restore)",
    "Implement issue priority auto-escalation rules",
    "Add custom fields support per project",
    "Issue ordering lost after drag-and-drop + refresh",
    "Add webhook triggers on issue state changes",
    "Implement issue linking (blocks / blocked-by / relates-to)",
    "Add SLA tracking with configurable breach alerts",
    # Backend / Performance
    "Database connection pool exhaustion under load",
    "Redis cache stampede on popular project pages",
    "Alembic migration conflict on concurrent merges",
    "Background job for stale issue notifications",
    "Add database query performance monitoring",
    # Frontend / UI
    "Dashboard shows stale data after status change",
    "Kanban board drag-and-drop position lost on refresh",
    "Add dark mode toggle to settings page",
    "Mobile responsive layout broken on issue detail",
    "Fix TypeScript strict mode errors in IssueDrawer",
    "Add loading skeleton for project board",
    "Issue filters don't persist in URL query params",
    "Add keyboard shortcuts for power users (⌘K, ⌘/)",
    "Memory leak in project switcher component",
    "Add confirmation dialog before deleting issues",
    "Implement toast notifications for async actions",
    "Fix z-index stacking issues with drawer + modal",
    "Add empty state illustrations for new projects",
    "Implement breadcrumb navigation for nested views",
    "Add virtualized list for 100+ issues performance",
    # Frontend / Features
    "Implement real-time notifications via WebSocket",
    "Add CSV export for filtered issue lists",
    "Implement assignee workload dashboard widget",
    "Add comment reactions (emoji picker)",
    "Implement issue templates for bug/feature/task",
    "Add attachment support (drag-drop file upload to S3)",
    "Implement sprint planning board view",
    "Add time tracking / logged hours per issue",
    "Implement activity feed on project dashboard",
    "Add user avatars and profile pictures",
    # Infrastructure
    "Set up AWS Elastic Beanstalk for backend",
    "Configure S3 + CloudFront for frontend SPA",
    "Set up RDS PostgreSQL with automated backups",
    "Implement blue-green deployment strategy",
    "Add health check endpoint for load balancer",
    "Configure auto-scaling based on CPU/request count",
    "Set up CloudWatch alarms for 5xx errors",
    "Implement database migration in CI pipeline",
    "Add Sentry error tracking integration",
    "Configure HTTPS with ACM certificate",
    # Testing / Quality
    "Add E2E tests for login → create issue → comment flow",
    "Fix flaky test in comment pagination spec",
    "Add integration tests for invitation system",
    "Implement visual regression testing with Playwright",
    "Add API contract tests (OpenAPI schema validation)",
    "Fix timezone handling in created_at timestamps",
    "Add load testing with k6 (target: 200 req/s)",
    # Documentation
    "Write API changelog for v1.0 release",
    "Add architecture decision records (ADRs)",
    "Document deployment runbook for new team members",
    "Add contributing guide with local setup steps",
    "Write user guide for project managers",
    # Mobile
    "Push notification not delivered on Android 14",
    "Offline mode fails to sync after reconnect",
    "Add biometric auth (fingerprint / Face ID)",
    "Implement deep linking for issue URLs",
    "Fix keyboard overlap on comment input (iOS)",
    # Design System
    "Tokens don't update on theme switch (hot reload)",
    "Add accessible focus ring styles to all buttons",
    "Create reusable Modal component with trap focus",
    "Add loading button state variant",
    "Implement responsive typography scale",
    # Analytics
    "Sprint burndown chart shows wrong velocity",
    "Add team workload distribution pie chart",
    "Implement cycle time histogram",
    "Custom date range picker for reports",
    "Export reports as PDF",
    # Integrations
    "Slack bot not posting on issue status change",
    "GitHub PR auto-link not matching issue IDs",
    "Jira import loses custom field mappings",
    "Webhook retry logic fails after 3 attempts",
    "Add Microsoft Teams notification channel",
]

ISSUE_DESCRIPTIONS = [
    "Users report that after a token refresh, the old token remains valid for several minutes. This defeats the purpose of token rotation and is a security concern.",
    "Multiple users have requested social login. Start with Google OAuth2, then add GitHub. Use the existing session cookie infrastructure.",
    "Auth endpoints currently have no rate limiting. A brute-force attack could exhaust credentials. Implement sliding window rate limit.",
    "Safari blocks the session cookie because SameSite defaults to Strict. Need to explicitly set SameSite=Lax and ensure HTTPS in production.",
    "The password reset token currently expires after 24 hours. Security best practice is 1 hour max. Update the token generation and validation.",
    "Deployed to Render — CORS preflight fails for POST /auth/login. Response headers look correct locally but are stripped in production.",
    "After 5 failed login attempts from the same IP/email, the account should be temporarily locked for 15 minutes. Show a clear error to the user.",
    None,
    "Currently GET /issues returns all issues at once. Need offset/limit params with total count in the response for frontend pagination.",
    "Loading 100 issues triggers 300+ queries due to lazy-loaded tags and assignees. Add joinedload for tags and selectinload for comments count.",
    "Current search uses ILIKE '%query%' which is slow and doesn't rank results. Implement pg_trgm trigram similarity with proper indexing.",
    None,
    "The assignee dropdown shows all users, but only project members should be valid assignees. Add backend validation.",
    "When issues are deleted, the data is permanently lost. Implement soft-delete with a 30-day retention period and admin restore.",
    None,
    None,
    "DnD works but column order resets after page reload. Need to persist sort_order field or use fractional ranking (LexoRank).",
    None,
    "Issues sometimes depend on each other. Add a linking system with relationship types: blocks, blocked-by, relates-to, duplicates.",
    None,
    "Under concurrent load (50+ req/s), the connection pool runs out. Need to tune pool_size/max_overflow or add PgBouncer.",
    "When a cached entry expires and 100 requests hit simultaneously, they all go to the DB. Implement cache stampede protection (lock + stale-while-revalidate).",
    "Two feature branches both generate migrations with the same down_revision. Need a CI check to detect multiple heads.",
    "Issues that have been in 'open' status for >14 days with no comments should trigger a Slack notification to the assignee.",
    None,
    "When dragging an issue to a new column, the status updates via PATCH but the UI reverts on page reload. Race condition in optimistic update.",
    "DnD works but the position within a column resets after refresh. The PATCH succeeds but the sort order isn't persisted anywhere.",
    None,
    "On screens <768px, the issue detail page overflows horizontally and the comment section is completely unusable. Drawer should be full-width on mobile.",
    "Strict mode reveals ~15 TypeScript errors in IssueDrawer and related components. Mostly missing null checks and incorrect event types.",
    "The board currently shows a spinner for 2+ seconds. Add skeleton loading state (shimmer effect) to reduce perceived load time.",
    "Filter dropdowns work but if you reload the page, all filters reset. Sync filter state with URL search params (?status=open&priority=high).",
    None,
    "The project switcher dropdown leaks event listeners on unmount, causing gradual memory growth. Visible after 30+ switches in a session.",
    "Critical actions (delete issue, remove member, leave project) currently execute immediately. Add a confirmation dialog with undo option.",
    None,
    "The drawer component renders above modals sometimes. Need proper z-index layering system: drawer=900, overlay=910, modal=950, toast=1000.",
    "New projects show a blank page until the first issue is created. Add illustrated empty states with CTAs for common actions.",
    None,
    "For projects with 100+ issues, the list renders all items causing jank. Implement react-window virtualization for smooth scrolling.",
    None,
    "Product wants to export the current filtered view as CSV for stakeholder reporting. Include all visible columns + timestamps.",
    None,
    None,
    "Teams keep creating issues with the same structure. Templates would save time: Bug (steps, expected, actual), Feature (user story, acceptance criteria), Task (description, subtasks).",
    "Need to allow users to attach screenshots and logs. Files go to S3 with presigned URLs. Metadata in a new `attachments` table with issue_id FK.",
    None,
    None,
    None,
    None,
    None,
    None,
    None,
    None,
    None,
    None,
    None,
    "Under auto-scaling, new instances take 45s to warm up. Health check should account for warmup period before routing traffic.",
    None,
    None,
    None,
    None,
    None,
    None,
    "E2E test for the complete flow: register → verify email → login → create project → create issue → add comment → filter → logout.",
    "The comment pagination test fails intermittently on CI but passes locally. Likely a timing issue with the async test setup.",
    None,
    None,
    None,
    "created_at shows in UTC but the UI doesn't convert to local timezone. Comments appear 'in the future' for users in negative UTC offsets.",
    None,
    None,
    None,
    None,
    None,
    None,
    None,
    None,
    None,
    None,
    None,
    None,
    None,
    None,
    None,
    None,
    None,
    None,
    None,
    None,
    None,
    None,
    None,
]

COMMENT_BODIES = [
    "I can reproduce this consistently on Chrome 120. Steps: login, navigate to board, drag any card.",
    "Is this blocking the release? If so, we should bump priority to critical.",
    "I've started a fix on a separate branch. Will open a PR by end of day.",
    "This might be related to the connection pooling issue we saw last week.",
    "+1, this has been annoying for a while. Would love to see it fixed.",
    "Could we use a feature flag to roll this out gradually?",
    "I think the root cause is in the middleware — the error handler strips CORS headers on 4xx responses.",
    "Let's discuss this in standup tomorrow. I have some design concerns about the proposed approach.",
    "Fixed in the latest commit. Can someone verify on staging?",
    "I tested this manually and it works. Adding unit tests now.",
    "The migration looks good but we need to backfill existing rows. I'll write a one-off script.",
    "Closing this as duplicate of #14. Same root cause, same fix.",
    "Reopening — the fix only addressed the happy path. Edge case still fails when the session expires mid-request.",
    "Can we add a loading spinner while the API call is in-flight? The UI feels unresponsive without feedback.",
    "The error message is confusing for end users. Should we rephrase to something less technical?",
    "This is a great idea but probably out of scope for this sprint. Moving to backlog.",
    "I've added this to the backlog. Will prioritize in next planning session based on user feedback.",
    "Performance looks good now — response time down from 800ms to 120ms after adding the index.",
    "The test is flaky on CI but passes locally. Might be a timing issue with the async event loop.",
    "Approved. Let's merge once CI is green. Nice work on the edge case handling!",
    "We should document this behavior change in the API changelog before the next release.",
    "I'm not sure this is the right approach. What about using Redis pub/sub instead of polling?",
    "Good catch! I missed that edge case. Updating the PR now with a fix + regression test.",
    "This breaks backward compatibility. We need to version the endpoint (v2) or add a deprecation period.",
    "The UI looks much better now. One small nit: the spacing on mobile could use some tightening.",
    "Can we add an integration test for this flow? Unit tests alone don't give me confidence here.",
    "I'll pick this up. ETA: 2 days for the backend, 1 more for the frontend.",
    "Blocked by the database migration (#23). Can we get that merged first?",
    "Ship it! Looks great. Clean implementation and good test coverage.",
    "We need to handle the case where the user's session expires mid-operation. Currently it just shows a white screen.",
    "I ran the load test and we're hitting 95th percentile at 450ms. Target is 200ms. Need to investigate.",
    "The accessibility audit flagged this — screen readers can't navigate the kanban board. We need ARIA roles.",
    "This is a regression from last week's refactor. The old code handled this case correctly.",
    "Can we split this into smaller PRs? It's touching too many files to review effectively.",
    "I checked the logs and this error happens ~50 times/day in production. Definitely worth fixing.",
    "The design mockup is in Figma. Link: [redacted]. Let me know if you need the export assets.",
    "We need to coordinate with the mobile team on this — they depend on the same endpoint.",
    "I've added a feature flag so we can ship this dark and enable it per-user for beta testing.",
    "The migration ran successfully on staging. No data loss. Took ~3 seconds for 10k rows.",
    "This is a P0 for the demo on Friday. Can we get it prioritized?",
    "I've written a runbook for this scenario. Adding to the ops wiki.",
    "The security team flagged this in their review. We need to fix it before the next pen test.",
    "Tested on Safari, Chrome, Firefox, and Edge. All good. Mobile Safari has a minor CSS quirk but it's acceptable.",
    "This would be a great first issue for new team members. Well-scoped and documented.",
    "Let's pair on this tomorrow morning. I think the approach needs some architectural discussion first.",
]

TAG_NAMES = [
    "bug", "feature", "enhancement", "documentation", "performance",
    "security", "ui", "ux", "backend", "frontend", "infrastructure",
    "testing", "refactor", "urgent", "tech-debt", "accessibility",
    "mobile", "api", "database", "devops", "design", "analytics",
    "integration", "breaking-change", "good-first-issue",
]


# ---------------------------------------------------------------------------
# Seed logic
# ---------------------------------------------------------------------------

async def seed(force: bool = False) -> None:
    async with AsyncSessionLocal() as session:
        # Check if data already exists
        result = await session.execute(text("SELECT COUNT(*) FROM users"))
        count = result.scalar()
        if count and count > 2 and not force:
            print(f"Database already has {count} users. Skipping seed.")
            print("To re-seed, run with --force flag.")
            return

        if force and count and count > 0:
            print("Force mode: truncating all tables...")
            await session.execute(
                text(
                    "TRUNCATE comments, issue_tags, project_tags, issues, pinned_projects,"
                    " project_members, project_invitations,"
                    " projects, refresh_tokens, email_tokens, users"
                    " RESTART IDENTITY CASCADE"
                )
            )
            await session.commit()
            print("  Tables truncated.")

        print("Seeding database...")

        # --- Users ---
        users: list[User] = []
        for u in USERS_DATA:
            user = User(
                id=uuid4(),
                email=u["email"],
                username=u["username"],
                hashed_password=HASHED_PW,
                is_active=True,
                is_verified=True,
                role=u["role"],
            )
            session.add(user)
            users.append(user)

        await session.flush()
        print(f"  Created {len(users)} users")

        # --- Projects ---
        owners = [u for u in users if u.role == "owner"]
        projects: list[Project] = []
        for i, p in enumerate(PROJECTS_DATA):
            creator = owners[i % len(owners)]
            project = Project(
                title=p["title"],
                description=p["description"],
                created_by=creator.id,
            )
            session.add(project)
            projects.append(project)

        await session.flush()
        print(f"  Created {len(projects)} projects")

        # --- Project Members ---
        member_count = 0
        alice = users[0]  # alice_owner — ensure she's a member of every project
        # Track members per project for assignee validation later
        project_members: dict[int, list] = {}
        for project in projects:
            members_list = []
            # Creator is always a member
            creator = next((u for u in users if u.id == project.created_by), None)
            if creator:
                members_list.append(creator)
            # Add alice to every project she didn't create
            if project.created_by != alice.id:
                pm = ProjectMember(project_id=project.id, user_id=alice.id)
                session.add(pm)
                member_count += 1
                members_list.append(alice)
            # Add 5-10 random members (excluding creator and alice)
            eligible = [u for u in users if u.id != project.created_by and u.id != alice.id]
            n_members = random.randint(5, min(10, len(eligible)))
            members_to_add = random.sample(eligible, k=n_members)
            for user in members_to_add:
                pm = ProjectMember(project_id=project.id, user_id=user.id)
                session.add(pm)
                member_count += 1
                members_list.append(user)
            project_members[project.id] = members_list

        await session.flush()
        print(f"  Created {member_count} project memberships")

        # --- Project Tags ---
        project_tag_count = 0
        for project in projects:
            # Each project gets 8-15 tags from the pool
            n_tags = random.randint(8, 15)
            chosen = random.sample(TAG_NAMES, k=n_tags)
            for tag_name in chosen:
                pt = ProjectTag(project_id=project.id, name=tag_name)
                session.add(pt)
                project_tag_count += 1

        await session.flush()
        print(f"  Created {project_tag_count} project tags")

        # --- Pinned Projects ---
        pin_count = 0
        for user in users:
            # Each user pins 1-3 projects
            n_pins = random.randint(1, 3)
            pinned = random.sample(projects, k=n_pins)
            for proj in pinned:
                pp = PinnedProject(user_id=user.id, project_id=proj.id)
                session.add(pp)
                pin_count += 1

        await session.flush()
        print(f"  Created {pin_count} pinned projects")

        # --- Issues ---
        statuses = ["open", "in_progress", "closed"]
        priorities = ["low", "medium", "high", "critical"]
        issues: list[Issue] = []

        # Generate ~20 issues per project (reuse titles across projects)
        for project in projects:
            members = project_members.get(project.id, [])
            if not members:
                continue
            n_issues = random.randint(18, 24)
            chosen_titles = random.sample(
                ISSUE_TITLES, k=min(n_issues, len(ISSUE_TITLES))
            )
            for title in chosen_titles:
                creator = random.choice(members)
                # Assignee must be a project member (or None)
                assignee = random.choice(members) if random.random() > 0.15 else None

                # Weight statuses: more open/in_progress, fewer closed
                status_val = random.choices(
                    statuses, weights=[0.40, 0.35, 0.25], k=1
                )[0]
                priority_val = random.choices(
                    priorities, weights=[0.15, 0.40, 0.30, 0.15], k=1
                )[0]

                # Spread creation dates over last 45 days
                days_ago = random.randint(0, 45)
                hours_ago = random.randint(0, 23)
                created = datetime.now(UTC) - timedelta(
                    days=days_ago, hours=hours_ago,
                )

                # Use description from pool if available
                desc_idx = ISSUE_TITLES.index(title)
                desc = (
                    ISSUE_DESCRIPTIONS[desc_idx]
                    if desc_idx < len(ISSUE_DESCRIPTIONS)
                    else None
                )

                issue = Issue(
                    title=title,
                    description=desc,
                    status=status_val,
                    priority=priority_val,
                    assignee_id=assignee.id if assignee else None,
                    created_by=creator.id,
                    project_id=project.id,
                    created_at=created,
                    updated_at=created + timedelta(hours=random.randint(1, 72)),
                )
                session.add(issue)
                issues.append(issue)

        await session.flush()
        print(f"  Created {len(issues)} issues")

        # --- Tags ---
        # Create project-level tags per project, then assign to issues via issue_tags
        tag_count = 0
        for issue in issues:
            if issue.project_id is None:
                continue
            # 1-4 random tags per issue
            n_tags = random.randint(1, 4)
            chosen_tags = random.sample(TAG_NAMES, k=n_tags)
            for tag_name in chosen_tags:
                # Find or create the project tag
                project_id = issue.project_id
                # Check if we already have this project tag (lookup from DB)
                from sqlalchemy import select as sa_select
                stmt = sa_select(ProjectTag).where(
                    ProjectTag.project_id == project_id,
                    ProjectTag.name == tag_name,
                )
                result = await session.execute(stmt)
                pt = result.scalar_one_or_none()
                if pt is None:
                    pt = ProjectTag(project_id=project_id, name=tag_name)
                    session.add(pt)
                    await session.flush()
                # Insert into association table
                await session.execute(
                    issue_tags.insert().values(
                        issue_id=issue.id, project_tag_id=pt.id
                    )
                )
                tag_count += 1

        await session.flush()
        print(f"  Created {tag_count} issue tags")

        # --- Comments ---
        comment_count = 0
        all_comments: list[Comment] = []

        for issue in issues:
            # 1-8 top-level comments per issue
            n_comments = random.randint(1, 8)
            # Comment authors should be project members
            members = project_members.get(issue.project_id, users)
            for _ in range(n_comments):
                author = random.choice(members)
                body = random.choice(COMMENT_BODIES)
                days_after = random.randint(0, 7)
                created = issue.created_at + timedelta(
                    days=days_after, hours=random.randint(1, 23),
                )

                comment = Comment(
                    body=body,
                    issue_id=issue.id,
                    author_id=author.id,
                    parent_id=None,
                    created_at=created.replace(tzinfo=None),
                    updated_at=created.replace(tzinfo=None),
                )
                session.add(comment)
                all_comments.append(comment)
                comment_count += 1

        await session.flush()

        # --- Nested replies (~50% of comments get 1-3 replies) ---
        # Build issue→project lookup for reply author selection
        issue_project_map = {issue.id: issue.project_id for issue in issues}
        for comment in all_comments[:]:
            if random.random() > 0.5:
                continue
            n_replies = random.randint(1, 3)
            members = project_members.get(issue_project_map.get(comment.issue_id), users)
            for _ in range(n_replies):
                author = random.choice(members)
                body = random.choice(COMMENT_BODIES)
                created = comment.created_at + timedelta(
                    hours=random.randint(1, 48),
                )
                reply = Comment(
                    body=body,
                    issue_id=comment.issue_id,
                    author_id=author.id,
                    parent_id=comment.id,
                    created_at=created.replace(tzinfo=None),
                    updated_at=created.replace(tzinfo=None),
                )
                session.add(reply)
                comment_count += 1

        await session.commit()
        print(f"  Created {comment_count} comments (including nested replies)")

        print("\n" + "=" * 60)
        print("  SEED COMPLETE!")
        print("=" * 60)
        print(f"\n  Login credentials (all users): password = '{PASSWORD}'")
        print(f"\n  Users:      {len(users)}")
        print(f"  Projects:   {len(projects)}")
        print(f"  Members:    {member_count}")
        print(f"  Issues:     {len(issues)}")
        print(f"  Tags:       {tag_count} (issue) + {project_tag_count} (project)")
        print(f"  Comments:   {comment_count}")
        print(f"  Pins:       {pin_count}")
        print("\n  Users:")
        for u in users:
            print(f"    {u.username:<18} {u.email:<26} role={u.role}")
        print()


if __name__ == "__main__":
    force_flag = "--force" in sys.argv
    asyncio.run(seed(force=force_flag))
