"""add pinned_projects table

Revision ID: g7h8i9j0k1l2
Revises: f6g7h8i9j0k1
Create Date: 2026-05-04
"""

from alembic import op
import sqlalchemy as sa

# revision identifiers
revision = "g7h8i9j0k1l2"
down_revision = "f6g7h8i9j0k1"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "pinned_projects",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column(
            "user_id", sa.CHAR(36),
            sa.ForeignKey("users.id", ondelete="CASCADE"),
            nullable=False, index=True,
        ),
        sa.Column(
            "project_id", sa.Integer(),
            sa.ForeignKey("projects.id", ondelete="CASCADE"),
            nullable=False, index=True,
        ),
        sa.Column(
            "pinned_at", sa.DateTime(timezone=True),
            server_default=sa.func.now(), nullable=False,
        ),
        sa.UniqueConstraint("user_id", "project_id", name="uq_pinned_project"),
    )


def downgrade() -> None:
    op.drop_table("pinned_projects")
