"""add_gamification_points_to_tourists

Revision ID: 35b3bbcb7ca5
Revises: 8f6bc72dffb3
Create Date: 2025-11-24 16:19:25.976864

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = '35b3bbcb7ca5'
down_revision: Union[str, Sequence[str], None] = '8f6bc72dffb3'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Add gamification_points column to tourists table."""
    op.add_column(
        'tourists',
        sa.Column('gamification_points', sa.Integer(), nullable=False, server_default='0')
    )


def downgrade() -> None:
    """Remove gamification_points column from tourists table."""
    op.drop_column('tourists', 'gamification_points')
