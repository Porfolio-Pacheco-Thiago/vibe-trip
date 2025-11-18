"""add payment and booking fields to reservations

Revision ID: 20251118000000
Revises: 20251117035330
Create Date: 2025-11-18 00:00:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql


# revision identifiers, used by Alembic.
revision: str = '20251118000000'
down_revision: Union[str, Sequence[str], None] = '20251117035330'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Add payment and booking fields to reservation tables."""
    from sqlalchemy import text
    
    # Create ENUM type first (PostgreSQL requirement)
    conn = op.get_bind()
    
    # Check if we're on PostgreSQL
    if conn.dialect.name == 'postgresql':
        # Create ENUM type if it doesn't exist
        conn.execute(text(
            "DO $$ BEGIN "
            "CREATE TYPE paymentmethod AS ENUM ('TARJETA', 'TRANSFERENCIA', 'EFECTIVO', 'MERCADOPAGO'); "
            "EXCEPTION WHEN duplicate_object THEN null; "
            "END $$;"
        ))
    
    # Add columns to restaurant_reservation table
    op.add_column('restaurant_reservation', sa.Column('first_name', sa.String(length=100), nullable=False, server_default=''))
    op.add_column('restaurant_reservation', sa.Column('last_name', sa.String(length=100), nullable=False, server_default=''))
    op.add_column('restaurant_reservation', sa.Column('email', sa.String(length=255), nullable=False, server_default=''))
    op.add_column('restaurant_reservation', sa.Column('phone', sa.String(length=50), nullable=False, server_default=''))
    op.add_column('restaurant_reservation', sa.Column('special_requests', sa.Text(), nullable=True))
    op.add_column('restaurant_reservation', sa.Column('payment_method', sa.Enum('TARJETA', 'TRANSFERENCIA', 'EFECTIVO', 'MERCADOPAGO', name='paymentmethod'), nullable=False, server_default='TARJETA'))
    op.add_column('restaurant_reservation', sa.Column('payment_confirmed', sa.Boolean(), nullable=False, server_default='0'))
    op.add_column('restaurant_reservation', sa.Column('total_price', sa.Float(), nullable=False, server_default='0.0'))

    # Add columns to tour_reservation table
    op.add_column('tour_reservation', sa.Column('first_name', sa.String(length=100), nullable=False, server_default=''))
    op.add_column('tour_reservation', sa.Column('last_name', sa.String(length=100), nullable=False, server_default=''))
    op.add_column('tour_reservation', sa.Column('email', sa.String(length=255), nullable=False, server_default=''))
    op.add_column('tour_reservation', sa.Column('phone', sa.String(length=50), nullable=False, server_default=''))
    op.add_column('tour_reservation', sa.Column('special_requests', sa.Text(), nullable=True))
    op.add_column('tour_reservation', sa.Column('payment_method', sa.Enum('TARJETA', 'TRANSFERENCIA', 'EFECTIVO', 'MERCADOPAGO', name='paymentmethod'), nullable=False, server_default='TARJETA'))
    op.add_column('tour_reservation', sa.Column('payment_confirmed', sa.Boolean(), nullable=False, server_default='0'))
    op.add_column('tour_reservation', sa.Column('total_price', sa.Float(), nullable=False, server_default='0.0'))


def downgrade() -> None:
    """Remove payment and booking fields from reservation tables."""
    from sqlalchemy import text
    
    # Remove columns from tour_reservation table
    op.drop_column('tour_reservation', 'total_price')
    op.drop_column('tour_reservation', 'payment_confirmed')
    op.drop_column('tour_reservation', 'payment_method')
    op.drop_column('tour_reservation', 'special_requests')
    op.drop_column('tour_reservation', 'phone')
    op.drop_column('tour_reservation', 'email')
    op.drop_column('tour_reservation', 'last_name')
    op.drop_column('tour_reservation', 'first_name')

    # Remove columns from restaurant_reservation table
    op.drop_column('restaurant_reservation', 'total_price')
    op.drop_column('restaurant_reservation', 'payment_confirmed')
    op.drop_column('restaurant_reservation', 'payment_method')
    op.drop_column('restaurant_reservation', 'special_requests')
    op.drop_column('restaurant_reservation', 'phone')
    op.drop_column('restaurant_reservation', 'email')
    op.drop_column('restaurant_reservation', 'last_name')
    op.drop_column('restaurant_reservation', 'first_name')

    # Drop the enum type (PostgreSQL only)
    conn = op.get_bind()
    if conn.dialect.name == 'postgresql':
        conn.execute(text('DROP TYPE IF EXISTS paymentmethod'))
