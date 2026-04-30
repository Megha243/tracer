"""add performance indexes and trigram extension

Revision ID: d4e5f6g7h8i9a
Revises: d4e5f6g7h8i9
Create Date: 2026-04-29 12:00:00.000000
"""

from alembic import op

# revision identifiers, used by Alembic.
revision = "d4e5f6g7h8i9a"
down_revision = "d4e5f6g7h8i9"
branch_labels = None
depends_on = None


def upgrade() -> None:
    # ------------------------------------------------------------------
    # Enable pg_trgm extension for trigram-based text search
    # (safe to call repeatedly — IF NOT EXISTS)
    # ------------------------------------------------------------------
    op.execute("CREATE EXTENSION IF NOT EXISTS pg_trgm")

    # ------------------------------------------------------------------
    # Issues table — FK and filter/sort columns
    # ------------------------------------------------------------------
    op.create_index("ix_issues_status", "issues", ["status"])
    op.create_index("ix_issues_priority", "issues", ["priority"])
    op.create_index("ix_issues_assignee_id", "issues", ["assignee_id"])
    op.create_index("ix_issues_created_by", "issues", ["created_by"])
    op.create_index("ix_issues_project_id", "issues", ["project_id"])
    op.create_index("ix_issues_created_at", "issues", ["created_at"])

    # GIN trigram index on issue title for fast ILIKE / similarity search
    op.execute(
        "CREATE INDEX ix_issues_title_trgm ON issues "
        "USING GIN (title gin_trgm_ops)"
    )

    # ------------------------------------------------------------------
    # Comments table — FK columns for lookups
    # ------------------------------------------------------------------
    op.create_index("ix_comments_issue_id", "comments", ["issue_id"])
    op.create_index("ix_comments_author_id", "comments", ["author_id"])
    op.create_index("ix_comments_parent_id", "comments", ["parent_id"])

    # ------------------------------------------------------------------
    # Tags table — FK column
    # ------------------------------------------------------------------
    op.create_index("ix_tags_issue_id", "tags", ["issue_id"])

    # ------------------------------------------------------------------
    # Project members — individual FK indexes for fast lookups
    # ------------------------------------------------------------------
    op.create_index(
        "ix_project_members_user_id", "project_members", ["user_id"]
    )
    op.create_index(
        "ix_project_members_project_id",
        "project_members",
        ["project_id"],
    )

    # ------------------------------------------------------------------
    # Projects table — creator FK
    # ------------------------------------------------------------------
    op.create_index(
        "ix_projects_created_by", "projects", ["created_by"]
    )


def downgrade() -> None:
    op.drop_index("ix_projects_created_by", table_name="projects")
    op.drop_index(
        "ix_project_members_project_id", table_name="project_members"
    )
    op.drop_index(
        "ix_project_members_user_id", table_name="project_members"
    )
    op.drop_index("ix_tags_issue_id", table_name="tags")
    op.drop_index("ix_comments_parent_id", table_name="comments")
    op.drop_index("ix_comments_author_id", table_name="comments")
    op.drop_index("ix_comments_issue_id", table_name="comments")
    op.execute("DROP INDEX IF EXISTS ix_issues_title_trgm")
    op.drop_index("ix_issues_created_at", table_name="issues")
    op.drop_index("ix_issues_project_id", table_name="issues")
    op.drop_index("ix_issues_created_by", table_name="issues")
    op.drop_index("ix_issues_assignee_id", table_name="issues")
    op.drop_index("ix_issues_priority", table_name="issues")
    op.drop_index("ix_issues_status", table_name="issues")
    op.execute("DROP EXTENSION IF EXISTS pg_trgm")
