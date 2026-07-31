"""add record history

Revision ID: 75b1184ca1a4
Revises: 0002
Create Date: 2026-07-30 16:00:00.000000

"""
from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision = '75b1184ca1a4'
down_revision = '0002'
branch_labels = None
depends_on = None


def upgrade():
    op.create_table('record_history',
    sa.Column('id', sa.Integer(), nullable=False),
    sa.Column('record_id', sa.Integer(), nullable=False),
    sa.Column('business_case_id', sa.Integer(), nullable=False),
    sa.Column('action', sa.String(length=20), nullable=False),
    sa.Column('old_data', sa.JSON(), nullable=True),
    sa.Column('new_data', sa.JSON(), nullable=True),
    sa.Column('changed_by', sa.String(length=64), nullable=True),
    sa.Column('changed_at', sa.DateTime(), server_default=sa.text('now()'), nullable=False),
    sa.ForeignKeyConstraint(['business_case_id'], ['business_cases.id'], ondelete='CASCADE'),
    sa.ForeignKeyConstraint(['record_id'], ['records.id'], ondelete='CASCADE'),
    sa.PrimaryKeyConstraint('id')
    )
    op.create_index(op.f('ix_record_history_business_case_id'), 'record_history', ['business_case_id'], unique=False)
    op.create_index(op.f('ix_record_history_id'), 'record_history', ['id'], unique=False)
    op.create_index(op.f('ix_record_history_record_id'), 'record_history', ['record_id'], unique=False)


def downgrade():
    op.drop_index(op.f('ix_record_history_record_id'), table_name='record_history')
    op.drop_index(op.f('ix_record_history_id'), table_name='record_history')
    op.drop_index(op.f('ix_record_history_business_case_id'), table_name='record_history')
    op.drop_table('record_history')
