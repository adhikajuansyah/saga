"""initial_multi_tenant_schema

Revision ID: 1234567890ab
Revises: 
Create Date: 2026-08-04 12:00:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

# revision identifiers, used by Alembic.
revision: str = "1234567890ab"
down_revision: Union[str, None] = None
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # 1. Companies
    op.create_table(
        "companies",
        sa.Column("id", sa.Integer(), primary_key=True, index=True),
        sa.Column("name", sa.String(length=100), nullable=False, unique=True, index=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=True),
    )
    
    # 2. Divisions
    op.create_table(
        "divisions",
        sa.Column("id", sa.Integer(), primary_key=True, index=True),
        sa.Column("company_id", sa.Integer(), sa.ForeignKey("companies.id"), nullable=False),
        sa.Column("name", sa.String(length=100), nullable=False, index=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=True),
    )
    
    # 3. Users
    op.create_table(
        "users",
        sa.Column("id", sa.Integer(), primary_key=True, index=True),
        sa.Column("username", sa.String(length=64), unique=True, index=True, nullable=False),
        sa.Column("hashed_password", sa.String(length=128), nullable=False),
        sa.Column("role", sa.String(length=50), nullable=False),
        sa.Column("company_id", sa.Integer(), sa.ForeignKey("companies.id"), nullable=True),
        sa.Column("division_id", sa.Integer(), sa.ForeignKey("divisions.id"), nullable=True),
        sa.Column("is_active", sa.Boolean(), server_default=sa.true(), nullable=False),
    )

    # 4. Business Cases
    op.create_table(
        "business_cases",
        sa.Column("id", sa.Integer(), primary_key=True, index=True),
        sa.Column("name", sa.String(length=128), nullable=False),
        sa.Column("slug", sa.String(length=128), unique=True, index=True, nullable=False),
        sa.Column("description", sa.String(length=256), nullable=True),
        sa.Column("division_id", sa.Integer(), sa.ForeignKey("divisions.id"), nullable=True),
    )

    # 5. Field Definitions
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
    op.create_index("ix_field_definitions_business_case_id", "field_definitions", ["business_case_id"])

    # 6. Records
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

    # 7. Record History
    op.create_table(
        "record_history",
        sa.Column("id", sa.Integer(), primary_key=True, index=True),
        sa.Column("record_id", sa.Integer(), sa.ForeignKey("records.id", ondelete="CASCADE"), nullable=False, index=True),
        sa.Column("business_case_id", sa.Integer(), sa.ForeignKey("business_cases.id", ondelete="CASCADE"), nullable=False, index=True),
        sa.Column("action", sa.String(length=20), nullable=False),
        sa.Column("old_data", sa.JSON(), nullable=True),
        sa.Column("new_data", sa.JSON(), nullable=True),
        sa.Column("changed_by", sa.String(length=64), nullable=True),
        sa.Column("changed_at", sa.DateTime(), server_default=sa.text("now()"), nullable=False),
    )


def downgrade() -> None:
    op.drop_table("record_history")
    op.drop_table("records")
    op.drop_table("field_definitions")
    op.drop_table("business_cases")
    op.drop_table("users")
    op.drop_table("divisions")
    op.drop_table("companies")
