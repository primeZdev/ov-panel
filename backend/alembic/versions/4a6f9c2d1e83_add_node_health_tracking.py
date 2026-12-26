"""add cached node health tracking

Revision ID: 4a6f9c2d1e83
Revises: d8f52b1a6c34
Create Date: 2026-12-26

"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = "4a6f9c2d1e83"
down_revision: Union[str, None] = "d8f52b1a6c34"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column(
        "nodes", sa.Column("last_seen_at", sa.DateTime(timezone=True), nullable=True)
    )
    op.add_column("nodes", sa.Column("health_data", sa.JSON(), nullable=True))
    op.execute(
        sa.text("UPDATE nodes SET last_seen_at = CURRENT_TIMESTAMP WHERE status = 1")
    )


def downgrade() -> None:
    op.drop_column("nodes", "health_data")
    op.drop_column("nodes", "last_seen_at")
