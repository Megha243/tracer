"""normalize issue tags to many-to-many via issue_tags

Revision ID: i9j0k1l2m3n4
Revises: h8i9j0k1l2m3
Create Date: 2026-05-05

Replaces the denormalized `tags` table (flat rows with name per issue)
with a proper many-to-many join table `issue_tags` linking issues to
project_tags entries.
"""

from alembic import op
import sqlalchemy as sa

revision = "i9j0k1l2m3n4"
down_revision = "h8i9j0k1l2m3"
branch_labels = None
depends_on = None


def upgrade() -> None:
    # 1. Create the new association table
    op.create_table(
        "issue_tags",
        sa.Column(
            "issue_id",
            sa.Integer,
            sa.ForeignKey("issues.id", ondelete="CASCADE"),
            primary_key=True,
        ),
        sa.Column(
            "project_tag_id",
            sa.Integer,
            sa.ForeignKey("project_tags.id", ondelete="CASCADE"),
            primary_key=True,
        ),
    )

    # 2. Migrate existing data: for each (issue_id, name) in tags,
    #    find (or create) the matching project_tag and insert into issue_tags.
    #    This uses raw SQL for data migration.
    op.execute("""
        INSERT INTO issue_tags (issue_id, project_tag_id)
        SELECT DISTINCT t.issue_id, pt.id
        FROM tags t
        JOIN issues i ON t.issue_id = i.id
        JOIN project_tags pt ON pt.project_id = i.project_id AND pt.name = t.name
        WHERE i.project_id IS NOT NULL
    """)

    # 3. Drop the old denormalized tags table
    with op.batch_alter_table("tags", schema=None) as batch_op:
        batch_op.drop_index("ix_tags_issue_id")
        batch_op.drop_index(batch_op.f("ix_tags_name"))
    op.drop_table("tags")


def downgrade() -> None:
    # Recreate the old tags table
    op.create_table(
        "tags",
        sa.Column("id", sa.Integer(), nullable=False, primary_key=True),
        sa.Column("name", sa.String(length=50), nullable=False),
        sa.Column("issue_id", sa.Integer(), nullable=False),
        sa.ForeignKeyConstraint(["issue_id"], ["issues.id"], ondelete="CASCADE"),
    )
    with op.batch_alter_table("tags", schema=None) as batch_op:
        batch_op.create_index(batch_op.f("ix_tags_name"), ["name"], unique=False)
        batch_op.create_index("ix_tags_issue_id", ["issue_id"])

    # Migrate data back
    op.execute("""
        INSERT INTO tags (name, issue_id)
        SELECT pt.name, it.issue_id
        FROM issue_tags it
        JOIN project_tags pt ON it.project_tag_id = pt.id
    """)

    op.drop_table("issue_tags")
