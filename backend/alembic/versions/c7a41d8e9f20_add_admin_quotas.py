"""add per-admin user and traffic allocation limits

Revision ID: c7a41d8e9f20
Revises: 0f7118ad11ee
Create Date: 2026-12-15

"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = "c7a41d8e9f20"
down_revision: Union[str, None] = "0f7118ad11ee"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column("admins", sa.Column("max_users", sa.Integer(), nullable=True))
    op.add_column(
        "admins", sa.Column("max_traffic_bytes", sa.BigInteger(), nullable=True)
    )


def downgrade() -> None:
    op.drop_column("admins", "max_traffic_bytes")
    op.drop_column("admins", "max_users")
