"""user business case permissions

Revision ID: 0002
Revises: 0001
Create Date: 2026-06-17

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = "0002"
down_revision: Union[str, None] = "0001"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "user_business_cases",
        sa.Column("id", sa.Integer(), primary_key=True, index=True),
        sa.Column(
            "user_id",
            sa.Integer(),
            sa.ForeignKey("users.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column(
            "business_case_id",
            sa.Integer(),
            sa.ForeignKey("business_cases.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.UniqueConstraint("user_id", "business_case_id", name="uq_user_business_case"),
    )
    op.create_index("ix_user_business_cases_user_id", "user_business_cases", ["user_id"])
    op.create_index(
        "ix_user_business_cases_business_case_id", "user_business_cases", ["business_case_id"]
    )


def downgrade() -> None:
    op.drop_index("ix_user_business_cases_business_case_id", table_name="user_business_cases")
    op.drop_index("ix_user_business_cases_user_id", table_name="user_business_cases")
    op.drop_table("user_business_cases")
