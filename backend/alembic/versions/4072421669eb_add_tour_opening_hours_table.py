"""add_tour_opening_hours_table

Revision ID: 4072421669eb
Revises: 96f51f906575
Create Date: 2025-11-08 20:40:01.540008

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = '4072421669eb'
down_revision: Union[str, Sequence[str], None] = '96f51f906575'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    # Create tour_opening_hours table
    op.create_table(
        'tour_opening_hours',
        sa.Column('tour_id', sa.Integer(), nullable=False),
        sa.Column('capacity', sa.Integer(), nullable=False),
        sa.Column('duration', sa.Integer(), nullable=False),
        sa.Column('monday_open_hour', sa.Time(), nullable=True),
        sa.Column('monday_close_hour', sa.Time(), nullable=True),
        sa.Column('tuesday_open_hour', sa.Time(), nullable=True),
        sa.Column('tuesday_close_hour', sa.Time(), nullable=True),
        sa.Column('wednesday_open_hour', sa.Time(), nullable=True),
        sa.Column('wednesday_close_hour', sa.Time(), nullable=True),
        sa.Column('thursday_open_hour', sa.Time(), nullable=True),
        sa.Column('thursday_close_hour', sa.Time(), nullable=True),
        sa.Column('friday_open_hour', sa.Time(), nullable=True),
        sa.Column('friday_close_hour', sa.Time(), nullable=True),
        sa.Column('saturday_open_hour', sa.Time(), nullable=True),
        sa.Column('saturday_close_hour', sa.Time(), nullable=True),
        sa.Column('sunday_open_hour', sa.Time(), nullable=True),
        sa.Column('sunday_close_hour', sa.Time(), nullable=True),
        sa.ForeignKeyConstraint(['tour_id'], ['tours.id'], ),
        sa.PrimaryKeyConstraint('tour_id')
    )


def downgrade() -> None:
    """Downgrade schema."""
    op.drop_table('tour_opening_hours')
