"""add non-refundable admin traffic quota ledger

Revision ID: d8f52b1a6c34
Revises: c7a41d8e9f20
Create Date: 2026-12-15

"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = "d8f52b1a6c34"
down_revision: Union[str, None] = "c7a41d8e9f20"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column(
        "users",
        sa.Column(
            "traffic_quota_committed_bytes",
            sa.BigInteger(),
            nullable=False,
            server_default="0",
        ),
    )
    op.execute(
        sa.text(
            "UPDATE users SET traffic_quota_committed_bytes = "
            "MAX(COALESCE(total, 0), COALESCE(used, 0))"
        )
    )
    op.add_column(
        "admins",
        sa.Column(
            "traffic_allocated_bytes",
            sa.BigInteger(),
            nullable=False,
            server_default="0",
        ),
    )
    op.execute(
        sa.text(
            "UPDATE admins SET traffic_allocated_bytes = "
            "(SELECT COALESCE(SUM(traffic_quota_committed_bytes), 0) FROM users "
            "WHERE users.owner = admins.username)"
        )
    )


def downgrade() -> None:
    op.drop_column("admins", "traffic_allocated_bytes")
    op.drop_column("users", "traffic_quota_committed_bytes")
