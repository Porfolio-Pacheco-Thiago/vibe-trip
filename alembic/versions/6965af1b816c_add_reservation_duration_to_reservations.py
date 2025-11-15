"""add_reservation_duration_to_reservations

Revision ID: 6965af1b816c
Revises: 9aa4dca596a5
Create Date: 2025-11-15 19:40:47.928479

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = '6965af1b816c'
down_revision: Union[str, Sequence[str], None] = '9aa4dca596a5'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    # Add reservation_duration column to restaurant_reservation
    op.add_column('restaurant_reservation', sa.Column('reservation_duration', sa.Integer(), nullable=False, server_default='1'))
    
    # Add reservation_duration column to tour_reservation
    op.add_column('tour_reservation', sa.Column('reservation_duration', sa.Integer(), nullable=False, server_default='1'))


def downgrade() -> None:
    """Downgrade schema."""
    # Remove reservation_duration column from tour_reservation
    op.drop_column('tour_reservation', 'reservation_duration')
    
    # Remove reservation_duration column from restaurant_reservation
    op.drop_column('restaurant_reservation', 'reservation_duration')
