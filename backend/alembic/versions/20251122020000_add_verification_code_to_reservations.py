"""add verification_code to reservations

Revision ID: 20251122020000
Revises: 20251122010000
Create Date: 2025-11-22 02:00:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = '20251122020000'
down_revision: Union[str, None] = '20251122010000'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Add verification_code column to tour_reservation and restaurant_reservation tables.

    This code is used to verify reservations at establishments.
    It's a 4-character alphanumeric code that's unique across both tables.
    """
    # Add verification_code to tour_reservation
    op.add_column(
        'tour_reservation',
        sa.Column('verification_code', sa.String(length=4), nullable=True)
    )
    op.create_index(
        'ix_tour_reservation_verification_code',
        'tour_reservation',
        ['verification_code'],
        unique=True
    )

    # Add verification_code to restaurant_reservation
    op.add_column(
        'restaurant_reservation',
        sa.Column('verification_code', sa.String(length=4), nullable=True)
    )
    op.create_index(
        'ix_restaurant_reservation_verification_code',
        'restaurant_reservation',
        ['verification_code'],
        unique=True
    )


def downgrade() -> None:
    """Remove verification_code column from tour_reservation and restaurant_reservation tables."""
    # Drop from tour_reservation
    op.drop_index('ix_tour_reservation_verification_code', table_name='tour_reservation')
    op.drop_column('tour_reservation', 'verification_code')

    # Drop from restaurant_reservation
    op.drop_index('ix_restaurant_reservation_verification_code', table_name='restaurant_reservation')
    op.drop_column('restaurant_reservation', 'verification_code')
