"""make capacity optional and ensure tours table exists

Revision ID: d1e2f3a4b5c6
Revises: 5107546d97b5
Create Date: 2025-11-12 00:49:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy import inspect


# revision identifiers, used by Alembic.
revision: str = 'd1e2f3a4b5c6'
down_revision: Union[str, Sequence[str], None] = '5107546d97b5'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Make capacity nullable in restaurants and create tours table if needed."""
    connection = op.get_bind()
    inspector = inspect(connection)
    
    # Check if tours table exists, if not create it
    if 'tours' not in inspector.get_table_names():
        op.create_table(
            'tours',
            sa.Column('id', sa.Integer(), autoincrement=True, nullable=False),
            sa.Column('agency_id', sa.Integer(), nullable=True),
            sa.Column('title', sa.String(length=500), nullable=False),
            sa.Column('price', sa.Numeric(precision=10, scale=2), nullable=False),
            sa.Column('description', sa.String(length=2000), nullable=False),
            sa.Column('capacity', sa.Integer(), nullable=True),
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
    else:
        # Tours table exists, just make capacity nullable
        with op.batch_alter_table('tours', schema=None) as batch_op:
            batch_op.alter_column('capacity',
                                  existing_type=sa.INTEGER(),
                                  nullable=True)
    
    # Make capacity nullable in restaurants table
    with op.batch_alter_table('restaurants', schema=None) as batch_op:
        batch_op.alter_column('capacity',
                              existing_type=sa.INTEGER(),
                              nullable=True)


def downgrade() -> None:
    """Revert changes."""
    # Make capacity NOT NULL again in restaurants
    with op.batch_alter_table('restaurants', schema=None) as batch_op:
        batch_op.alter_column('capacity',
                              existing_type=sa.INTEGER(),
                              nullable=False)
    
    # If we created tours table in this migration, we could drop it
    # But since it might have existed before, we'll just make capacity NOT NULL
    connection = op.get_bind()
    inspector = inspect(connection)
    
    if 'tours' in inspector.get_table_names():
        with op.batch_alter_table('tours', schema=None) as batch_op:
            batch_op.alter_column('capacity',
                                  existing_type=sa.INTEGER(),
                                  nullable=False)
