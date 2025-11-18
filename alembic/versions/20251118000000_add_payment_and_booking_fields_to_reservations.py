"""add payment and booking fields to reservations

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
    """Add payment and booking fields to reservation tables."""
    # Add columns to restaurant_reservation table
    op.add_column('restaurant_reservation', sa.Column('first_name', sa.String(length=100), nullable=False, server_default=''))
    op.add_column('restaurant_reservation', sa.Column('last_name', sa.String(length=100), nullable=False, server_default=''))
    op.add_column('restaurant_reservation', sa.Column('email', sa.String(length=255), nullable=False, server_default=''))
    op.add_column('restaurant_reservation', sa.Column('phone', sa.String(length=50), nullable=False, server_default=''))
    op.add_column('restaurant_reservation', sa.Column('special_requests', sa.Text(), nullable=True))
    op.add_column('restaurant_reservation', sa.Column('payment_method', sa.Enum('TARJETA', 'TRANSFERENCIA', 'EFECTIVO', 'MERCADOPAGO', name='paymentmethod'), nullable=False, server_default='TARJETA'))
    op.add_column('restaurant_reservation', sa.Column('card_number_last4', sa.String(length=4), nullable=True))
    op.add_column('restaurant_reservation', sa.Column('card_name', sa.String(length=255), nullable=True))
    op.add_column('restaurant_reservation', sa.Column('payment_confirmed', sa.Boolean(), nullable=False, server_default='0'))
    op.add_column('restaurant_reservation', sa.Column('total_price', sa.Float(), nullable=False, server_default='0.0'))

    # Remove server defaults after adding columns
    op.alter_column('restaurant_reservation', 'first_name', server_default=None)
    op.alter_column('restaurant_reservation', 'last_name', server_default=None)
    op.alter_column('restaurant_reservation', 'email', server_default=None)
    op.alter_column('restaurant_reservation', 'phone', server_default=None)
    op.alter_column('restaurant_reservation', 'payment_method', server_default=None)
    op.alter_column('restaurant_reservation', 'payment_confirmed', server_default=None)
    op.alter_column('restaurant_reservation', 'total_price', server_default=None)

    # Add columns to tour_reservation table
    op.add_column('tour_reservation', sa.Column('first_name', sa.String(length=100), nullable=False, server_default=''))
    op.add_column('tour_reservation', sa.Column('last_name', sa.String(length=100), nullable=False, server_default=''))
    op.add_column('tour_reservation', sa.Column('email', sa.String(length=255), nullable=False, server_default=''))
    op.add_column('tour_reservation', sa.Column('phone', sa.String(length=50), nullable=False, server_default=''))
    op.add_column('tour_reservation', sa.Column('special_requests', sa.Text(), nullable=True))
    op.add_column('tour_reservation', sa.Column('payment_method', sa.Enum('TARJETA', 'TRANSFERENCIA', 'EFECTIVO', 'MERCADOPAGO', name='paymentmethod'), nullable=False, server_default='TARJETA'))
    op.add_column('tour_reservation', sa.Column('card_number_last4', sa.String(length=4), nullable=True))
    op.add_column('tour_reservation', sa.Column('card_name', sa.String(length=255), nullable=True))
    op.add_column('tour_reservation', sa.Column('payment_confirmed', sa.Boolean(), nullable=False, server_default='0'))
    op.add_column('tour_reservation', sa.Column('total_price', sa.Float(), nullable=False, server_default='0.0'))

    # Remove server defaults after adding columns
    op.alter_column('tour_reservation', 'first_name', server_default=None)
    op.alter_column('tour_reservation', 'last_name', server_default=None)
    op.alter_column('tour_reservation', 'email', server_default=None)
    op.alter_column('tour_reservation', 'phone', server_default=None)
    op.alter_column('tour_reservation', 'payment_method', server_default=None)
    op.alter_column('tour_reservation', 'payment_confirmed', server_default=None)
    op.alter_column('tour_reservation', 'total_price', server_default=None)


def downgrade() -> None:
    """Remove payment and booking fields from reservation tables."""
    # Remove columns from tour_reservation table
    op.drop_column('tour_reservation', 'total_price')
    op.drop_column('tour_reservation', 'payment_confirmed')
    op.drop_column('tour_reservation', 'card_name')
    op.drop_column('tour_reservation', 'card_number_last4')
    op.drop_column('tour_reservation', 'payment_method')
    op.drop_column('tour_reservation', 'special_requests')
    op.drop_column('tour_reservation', 'phone')
    op.drop_column('tour_reservation', 'email')
    op.drop_column('tour_reservation', 'last_name')
    op.drop_column('tour_reservation', 'first_name')

    # Remove columns from restaurant_reservation table
    op.drop_column('restaurant_reservation', 'total_price')
    op.drop_column('restaurant_reservation', 'payment_confirmed')
    op.drop_column('restaurant_reservation', 'card_name')
    op.drop_column('restaurant_reservation', 'card_number_last4')
    op.drop_column('restaurant_reservation', 'payment_method')
    op.drop_column('restaurant_reservation', 'special_requests')
    op.drop_column('restaurant_reservation', 'phone')
    op.drop_column('restaurant_reservation', 'email')
    op.drop_column('restaurant_reservation', 'last_name')
    op.drop_column('restaurant_reservation', 'first_name')

    # Drop the enum type
    op.execute('DROP TYPE IF EXISTS paymentmethod')
