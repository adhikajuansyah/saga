"""initial schema

Revision ID: 0001
Revises:
Create Date: 2026-06-13

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

# revision identifiers, used by Alembic.
revision: str = "0001"
down_revision: Union[str, None] = None
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "users",
        sa.Column("id", sa.Integer(), primary_key=True, index=True),
        sa.Column("username", sa.String(length=64), nullable=False),
        sa.Column("hashed_password", sa.String(length=255), nullable=False),
        sa.Column(
            "role",
            sa.Enum("admin", "editor", "viewer", name="userrole"),
            nullable=False,
            server_default="viewer",
        ),
    )
    op.create_index("ix_users_username", "users", ["username"], unique=True)

    op.create_table(
        "business_cases",
        sa.Column("id", sa.Integer(), primary_key=True, index=True),
        sa.Column("name", sa.String(length=128), nullable=False),
        sa.Column("slug", sa.String(length=128), nullable=False),
        sa.Column("description", sa.Text(), nullable=True),
        sa.Column("created_at", sa.DateTime(), server_default=sa.func.now()),
    )
    op.create_index("ix_business_cases_slug", "business_cases", ["slug"], unique=True)

    op.create_table(
        "field_definitions",
        sa.Column("id", sa.Integer(), primary_key=True, index=True),
        sa.Column(
            "business_case_id",
            sa.Integer(),
            sa.ForeignKey("business_cases.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("field_name", sa.String(length=64), nullable=False),
        sa.Column("field_label", sa.String(length=128), nullable=False),
        sa.Column(
            "field_type",
            sa.Enum("text", "number", "date", "dropdown", "checkbox", name="fieldtype"),
            nullable=False,
        ),
        sa.Column("is_required", sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column("validation_rule", sa.JSON(), nullable=True),
        sa.Column("options", sa.JSON(), nullable=True),
        sa.Column("display_order", sa.Integer(), nullable=False, server_default="0"),
    )
    op.create_index(
        "ix_field_definitions_business_case_id", "field_definitions", ["business_case_id"]
    )

    op.create_table(
        "records",
        sa.Column("id", sa.Integer(), primary_key=True, index=True),
        sa.Column(
            "business_case_id",
            sa.Integer(),
            sa.ForeignKey("business_cases.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("data", sa.JSON(), nullable=False),
        sa.Column("is_active", sa.Boolean(), nullable=False, server_default=sa.true()),
        sa.Column("created_by", sa.String(length=64), nullable=True),
        sa.Column("created_at", sa.DateTime(), server_default=sa.func.now()),
        sa.Column("updated_by", sa.String(length=64), nullable=True),
        sa.Column("updated_at", sa.DateTime(), server_default=sa.func.now()),
    )
    op.create_index("ix_records_business_case_id", "records", ["business_case_id"])
    op.create_index("ix_records_is_active", "records", ["is_active"])


def downgrade() -> None:
    op.drop_index("ix_records_is_active", table_name="records")
    op.drop_index("ix_records_business_case_id", table_name="records")
    op.drop_table("records")

    op.drop_index("ix_field_definitions_business_case_id", table_name="field_definitions")
    op.drop_table("field_definitions")

    op.drop_index("ix_business_cases_slug", table_name="business_cases")
    op.drop_table("business_cases")

    op.drop_index("ix_users_username", table_name="users")
    op.drop_table("users")
