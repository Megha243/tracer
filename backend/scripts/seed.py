"""Seed script — populates the database with realistic test data.

Usage:
    cd backend
    python -m scripts.seed

Requires DATABASE_URL in .env (or environment).
"""

from __future__ import annotations

import asyncio
import random
import sys
from datetime import datetime, timedelta, timezone
from uuid import uuid4

from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import AsyncSessionLocal, engine
from app.core.security import hash_password
from app.models.base import Base
from app.models.comment import Comment
from app.models.issue import Issue
from app.models.project import Project, ProjectMember
from app.models.tag import Tag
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
]

PROJECTS_DATA = [
    {
        "title": "Tracer Core",
        "description": "Main issue tracker backend and API services",
    },
    {
        "title": "Tracer Frontend",
        "description": "React SPA for the issue tracker — dashboard, boards, filters",
    },
    {
        "title": "Tracer Infra",
        "description": "AWS deployment, CI/CD pipelines, monitoring, and alerting",
    },
    {
        "title": "Tracer Mobile",
        "description": "React Native companion app for on-the-go issue management",
    },
    {
        "title": "Tracer Docs",
        "description": "Internal documentation, API reference, and developer guides",
    },
]

ISSUE_TITLES = [
    "JWT refresh token rotation not invalidating old tokens",
    "Dashboard shows stale data after issue status change",
    "Add pagination to issue list endpoint",
    "CORS error on production deploy",
    "Implement email verification flow",
    "Kanban board drag-and-drop loses position on refresh",
    "Add dark mode toggle to settings page",
    "Database connection pool exhaustion under load",
    "Fix TypeScript strict mode errors in IssueDrawer",
    "Add rate limiting to auth endpoints",
    "Implement password reset via email",
    "Issue filters don't persist in URL query params",
    "Add bulk status change for selected issues",
    "Optimize SQL queries — N+1 in issue list",
    "Add user avatars to comment threads",
    "Mobile responsive layout broken on issue detail",
    "Implement real-time notifications via WebSocket",
    "Add issue priority auto-escalation rule engine",
    "Fix timezone handling in created_at timestamps",
    "Add CSV export for filtered issue lists",
    "Implement assignee workload dashboard widget",
    "Add keyboard shortcuts for power users",
    "Fix memory leak in project switcher component",
    "Implement issue templates for common bug/feature types",
    "Add audit log for issue state changes",
    "Improve search — add full-text search with ranking",
    "Fix broken OAuth2 flow for GitHub login",
    "Add attachment support (file upload to S3)",
    "Implement sprint planning board view",
    "Add SLA tracking and breach alerts",
    "Fix race condition in optimistic DnD updates",
    "Add comment reactions (emoji picker)",
    "Implement issue linking (blocks/blocked-by)",
    "Add custom fields support per project",
    "Fix SSR hydration mismatch warnings",
    "Implement webhook integrations (Slack, Teams)",
    "Add time tracking / logged hours per issue",
    "Fix Alembic migration conflict on merge",
    "Add project-level roles (admin/member/viewer)",
    "Implement activity feed on project dashboard",
]

ISSUE_DESCRIPTIONS = [
    "Users are reporting that after a token refresh, the old token is still valid for several minutes. This defeats the purpose of rotation.",
    "When dragging an issue to a new column, the status updates but reverts visually on page reload. The PATCH call succeeds.",
    "Currently the GET /issues endpoint returns all issues at once. We need offset/limit with total count in response headers.",
    "Deployed to Render — CORS preflight fails for POST /auth/login. Headers look correct locally but not in production.",
    "After registration, users should receive a verification email. Without it, we can't trust email ownership.",
    "DnD works but the order within a column resets after page reload. Need to persist sort order or use a rank field.",
    None,
    "Under concurrent load (50+ req/s), the pool runs out. Need to tune pool_size or add connection queueing.",
    "Strict mode reveals ~15 errors in IssueDrawer and related components. Mostly missing null checks.",
    None,
    "Users who forget their password have no recovery path. Implement a secure reset flow with time-limited tokens.",
    "The filter dropdowns work but if you reload the page, all filters reset. Need to sync state with URL search params.",
    None,
    "Loading 100 issues triggers 300+ queries due to lazy-loaded relationships. Add proper joinedload/selectinload.",
    None,
    "On screens <768px, the issue detail page overflows horizontally and the comment section is unusable.",
    None,
    None,
    "created_at shows in UTC but the UI doesn't convert to local timezone. Comments appear 'in the future' for some users.",
    "Product wants to export the current filtered view as CSV for stakeholder reporting.",
    None,
    None,
    "The project switcher dropdown leaks event listeners on unmount, causing gradual memory growth.",
    "Teams keep creating issues with the same structure. Templates would save time and enforce consistency.",
    None,
    "Current search is ILIKE '%query%' which is slow and doesn't rank results. Switch to tsvector/tsquery.",
    None,
    "Need to allow users to attach screenshots and logs. Files go to S3, metadata in a new attachments table.",
    None,
    None,
    "When two users drag the same issue simultaneously, the last write wins and the first user sees a confusing revert.",
    None,
    "Issues sometimes depend on each other. Add a linking system with relationship types.",
    None,
    None,
    None,
    None,
    "Two feature branches both generate a migration with the same down_revision. Need to resolve heads.",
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
    "I think the root cause is in the middleware — the error handler strips CORS headers.",
    "Let's discuss this in standup tomorrow. I have some design concerns.",
    "Fixed in commit abc123. Can someone verify on staging?",
    "I tested this manually and it works. Adding unit tests now.",
    "The migration looks good but we need to backfill existing rows. SQL script attached.",
    "Closing this as duplicate of #14.",
    "Reopening — the fix only addressed the happy path. Edge case still fails.",
    "Can we add a loading spinner while the API call is in-flight?",
    "The error message is confusing for users. Should we rephrase?",
    "This is a great idea but probably out of scope for this sprint.",
    "I've added this to the backlog. Will prioritize next planning session.",
    "Performance looks good now — response time down from 800ms to 120ms.",
    "The test is flaky on CI but passes locally. Might be a timing issue.",
    "Approved. Let's merge once CI is green.",
    "We should document this behavior change in the API changelog.",
    "I'm not sure this is the right approach. What about using Redis for caching instead?",
    "Good catch! I missed that edge case. Updating the PR now.",
    "This breaks backward compatibility. We need to version the endpoint.",
    "The UI looks much better now. One small nit: the spacing on mobile could be tighter.",
    "Can we add an integration test for this flow? Unit tests alone don't give me confidence.",
    "I'll pick this up. ETA: 2 days.",
    "Blocked by the database migration. Can we get that merged first?",
    "Ship it! Looks great.",
    "We need to handle the case where the user's session expires mid-operation.",
]

TAG_NAMES = [
    "bug", "feature", "enhancement", "documentation", "performance",
    "security", "ui", "ux", "backend", "frontend", "infrastructure",
    "testing", "refactor", "urgent", "tech-debt", "accessibility",
    "mobile", "api", "database", "devops",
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
                    "TRUNCATE comments, tags, issues, project_members,"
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
        projects: list[Project] = []
        for i, p in enumerate(PROJECTS_DATA):
            # Alternate creators between the two owners
            creator = users[0] if i % 2 == 0 else users[6]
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
        for project in projects:
            # Add 3-5 random members (excluding creator)
            eligible = [u for u in users if u.id != project.created_by]
            members_to_add = random.sample(eligible, k=random.randint(3, 5))
            for user in members_to_add:
                pm = ProjectMember(project_id=project.id, user_id=user.id)
                session.add(pm)
                member_count += 1

        await session.flush()
        print(f"  Created {member_count} project memberships")

        # --- Issues ---
        statuses = ["open", "in_progress", "closed"]
        priorities = ["low", "medium", "high", "critical"]
        issues: list[Issue] = []

        for i, title in enumerate(ISSUE_TITLES):
            project = projects[i % len(projects)]
            creator = random.choice(users)
            assignee = random.choice(users) if random.random() > 0.2 else None

            # Weight statuses: more open, some in_progress, fewer closed
            status_val = random.choices(
                statuses, weights=[0.45, 0.35, 0.20], k=1
            )[0]
            priority_val = random.choices(
                priorities, weights=[0.2, 0.4, 0.3, 0.1], k=1
            )[0]

            # Spread creation dates over last 30 days
            days_ago = random.randint(0, 30)
            hours_ago = random.randint(0, 23)
            created = datetime.now(timezone.utc) - timedelta(
                days=days_ago, hours=hours_ago,
            )

            desc = ISSUE_DESCRIPTIONS[i] if i < len(ISSUE_DESCRIPTIONS) else None

            issue = Issue(
                title=title,
                description=desc,
                status=status_val,
                priority=priority_val,
                assignee_id=assignee.id if assignee else None,
                created_by=creator.id,
                project_id=project.id,
                created_at=created,
                updated_at=created + timedelta(hours=random.randint(1, 48)),
            )
            session.add(issue)
            issues.append(issue)

        await session.flush()
        print(f"  Created {len(issues)} issues")

        # --- Tags ---
        tag_count = 0
        for issue in issues:
            # 0-3 random tags per issue
            n_tags = random.randint(0, 3)
            chosen_tags = random.sample(TAG_NAMES, k=n_tags)
            for tag_name in chosen_tags:
                tag = Tag(name=tag_name, issue_id=issue.id)
                session.add(tag)
                tag_count += 1

        await session.flush()
        print(f"  Created {tag_count} tags")

        # --- Comments ---
        comment_count = 0
        all_comments: list[Comment] = []

        for issue in issues:
            # 0-5 top-level comments per issue
            n_comments = random.randint(0, 5)
            for _ in range(n_comments):
                author = random.choice(users)
                body = random.choice(COMMENT_BODIES)
                days_after = random.randint(0, 5)
                created = issue.created_at + timedelta(
                    days=days_after, hours=random.randint(1, 12),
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

        # --- Nested replies (some comments get 1-2 replies) ---
        for comment in all_comments[:]:
            if random.random() > 0.4:
                continue
            n_replies = random.randint(1, 2)
            for _ in range(n_replies):
                author = random.choice(users)
                body = random.choice(COMMENT_BODIES)
                created = comment.created_at + timedelta(
                    hours=random.randint(1, 24),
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

        print("\n--- Seed complete! ---")
        print(f"\nLogin credentials (all users): password = '{PASSWORD}'")
        print("\nUsers:")
        for u in users:
            print(f"  {u.username:<16} ({u.email:<24}) role={u.role}")
        print(f"\nProjects: {len(projects)}")
        print(f"Issues: {len(issues)}")
        print(f"Comments: {comment_count}")
        print(f"Tags: {tag_count}")


if __name__ == "__main__":
    force_flag = "--force" in sys.argv
    asyncio.run(seed(force=force_flag))
