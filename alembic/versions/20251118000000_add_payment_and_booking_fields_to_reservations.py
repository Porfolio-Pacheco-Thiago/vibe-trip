"""add booking fields to reservations

Revision ID: 20251118000000
Revises: 20251117035330
Create Date: 2025-11-18 00:00:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = '20251118000000'
down_revision: Union[str, Sequence[str], None] = '20251117035330'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Add booking fields to reservation tables."""
    # Add columns to restaurant_reservation table
    op.add_column('restaurant_reservation', sa.Column('first_name', sa.String(length=100), nullable=False, server_default=''))
    op.add_column('restaurant_reservation', sa.Column('last_name', sa.String(length=100), nullable=False, server_default=''))
    op.add_column('restaurant_reservation', sa.Column('email', sa.String(length=255), nullable=False, server_default=''))
    op.add_column('restaurant_reservation', sa.Column('phone', sa.String(length=50), nullable=False, server_default=''))
    op.add_column('restaurant_reservation', sa.Column('special_requests', sa.Text(), nullable=True))

    # Add columns to tour_reservation table
    op.add_column('tour_reservation', sa.Column('first_name', sa.String(length=100), nullable=False, server_default=''))
    op.add_column('tour_reservation', sa.Column('last_name', sa.String(length=100), nullable=False, server_default=''))
    op.add_column('tour_reservation', sa.Column('email', sa.String(length=255), nullable=False, server_default=''))
    op.add_column('tour_reservation', sa.Column('phone', sa.String(length=50), nullable=False, server_default=''))
    op.add_column('tour_reservation', sa.Column('special_requests', sa.Text(), nullable=True))


def downgrade() -> None:
    """Remove booking fields from reservation tables."""
    # Remove columns from tour_reservation table
    op.drop_column('tour_reservation', 'special_requests')
    op.drop_column('tour_reservation', 'phone')
    op.drop_column('tour_reservation', 'email')
    op.drop_column('tour_reservation', 'last_name')
    op.drop_column('tour_reservation', 'first_name')

    # Remove columns from restaurant_reservation table
    op.drop_column('restaurant_reservation', 'special_requests')
    op.drop_column('restaurant_reservation', 'phone')
    op.drop_column('restaurant_reservation', 'email')
    op.drop_column('restaurant_reservation', 'last_name')
    op.drop_column('restaurant_reservation', 'first_name')
