"""add status and cancelled_at to reservations

Revision ID: 20251118000001
Revises: 0a143cd3a972
Create Date: 2025-11-18 18:00:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

# revision identifiers, used by Alembic.
revision: str = '20251118000001'
down_revision: Union[str, None] = '0a143cd3a972'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Add status and cancelled_at columns to reservation tables."""
    # Create ENUM type for reservation status
    reservation_status = postgresql.ENUM('confirmed', 'cancelled', name='reservationstatus', create_type=True)
    reservation_status.create(op.get_bind(), checkfirst=True)

    # Add columns to tour_reservation table
    op.add_column('tour_reservation',
        sa.Column('status', sa.Enum('confirmed', 'cancelled', name='reservationstatus'),
                  nullable=False, server_default='confirmed'))
    op.add_column('tour_reservation',
        sa.Column('cancelled_at', sa.DateTime(), nullable=True))

    # Add columns to restaurant_reservation table
    op.add_column('restaurant_reservation',
        sa.Column('status', sa.Enum('confirmed', 'cancelled', name='reservationstatus'),
                  nullable=False, server_default='confirmed'))
    op.add_column('restaurant_reservation',
        sa.Column('cancelled_at', sa.DateTime(), nullable=True))


def downgrade() -> None:
    """Remove status and cancelled_at columns from reservation tables."""
    # Remove columns from restaurant_reservation table
    op.drop_column('restaurant_reservation', 'cancelled_at')
    op.drop_column('restaurant_reservation', 'status')

    # Remove columns from tour_reservation table
    op.drop_column('tour_reservation', 'cancelled_at')
    op.drop_column('tour_reservation', 'status')

    # Drop ENUM type
    reservation_status = postgresql.ENUM('confirmed', 'cancelled', name='reservationstatus')
    reservation_status.drop(op.get_bind(), checkfirst=True)
