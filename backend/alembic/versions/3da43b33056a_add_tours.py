"""add tours

Revision ID: 3da43b33056a
Revises: a1f7c3aeb4f3
Create Date: 2025-11-08 18:28:12.813922

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = '3da43b33056a'
down_revision: Union[str, Sequence[str], None] = 'a1f7c3aeb4f3'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Create tours table."""
    op.create_table(
        'tours',
        sa.Column('id', sa.Integer(), autoincrement=True, nullable=False),
        sa.Column('agency_id', sa.Integer(), nullable=True),
        sa.Column('title', sa.String(length=500), nullable=False),
        sa.Column('price', sa.Numeric(precision=10, scale=2), nullable=False),
        sa.Column('description', sa.String(length=2000), nullable=False),
        sa.Column('capacity', sa.Integer(), nullable=False),
        sa.Column('score', sa.Numeric(precision=3, scale=2), nullable=True),
        sa.Column('country', sa.String(length=100), nullable=False),
        sa.Column('locality', sa.String(length=100), nullable=False),
        sa.Column('place_id', sa.String(length=255), nullable=False),
        sa.Column('postal_code', sa.String(length=20), nullable=False),
        sa.Column('additional_info', sa.String(length=500), nullable=False),
        sa.Column('formatted_address', sa.String(length=500), nullable=False),
        sa.Column('latitude', sa.Float(), nullable=False),
        sa.Column('longitude', sa.Float(), nullable=False),
        sa.ForeignKeyConstraint(['agency_id'], ['tours_agency.id'], ),
        sa.PrimaryKeyConstraint('id')
    )


def downgrade() -> None:
    """Drop tours table."""
    op.drop_table('tours')
