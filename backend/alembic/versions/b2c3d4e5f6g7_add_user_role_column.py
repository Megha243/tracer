"""add user role column

Revision ID: b2c3d4e5f6g7
Revises: 5b5955be73cc
Create Date: 2026-04-29 10:00:00.000000

"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = "b2c3d4e5f6g7"
down_revision: Union[str, Sequence[str], None] = "5b5955be73cc"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Add role column to users table with default 'dev'."""
    op.add_column(
        "users",
        sa.Column("role", sa.String(length=20), nullable=False, server_default="dev"),
    )


def downgrade() -> None:
    """Remove role column from users table."""
    op.drop_column("users", "role")
