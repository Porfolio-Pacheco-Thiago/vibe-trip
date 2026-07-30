"""add booking fields to reservations

Revision ID: 20251118000000
Revises: 20251117035330
Create Date: 2025-11-18 00:00:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy import inspect


# revision identifiers, used by Alembic.
revision: str = '20251118000000'
down_revision: Union[str, Sequence[str], None] = '20251117035330'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Add booking fields to reservation tables.

    This migration is idempotent - it can be run multiple times safely.
    It adds booking information fields (first_name, last_name, email, phone, special_requests)
    to both restaurant_reservation and tour_reservation tables.
    """
    connection = op.get_bind()
    inspector = inspect(connection)

    print("🔍 Checking for missing columns in reservation tables...")

    # Check existing columns for restaurant_reservation table
    if 'restaurant_reservation' in inspector.get_table_names():
        restaurant_columns = [col['name'] for col in inspector.get_columns('restaurant_reservation')]

        # Add columns to restaurant_reservation table (idempotent - only if they don't exist)
        if 'first_name' not in restaurant_columns:
            print("   Adding first_name to restaurant_reservation")
            op.add_column('restaurant_reservation', sa.Column('first_name', sa.String(length=100), nullable=False, server_default=''))
        if 'last_name' not in restaurant_columns:
            print("   Adding last_name to restaurant_reservation")
            op.add_column('restaurant_reservation', sa.Column('last_name', sa.String(length=100), nullable=False, server_default=''))
        if 'email' not in restaurant_columns:
            print("   Adding email to restaurant_reservation")
            op.add_column('restaurant_reservation', sa.Column('email', sa.String(length=255), nullable=False, server_default=''))
        if 'phone' not in restaurant_columns:
            print("   Adding phone to restaurant_reservation")
            op.add_column('restaurant_reservation', sa.Column('phone', sa.String(length=50), nullable=False, server_default=''))
        if 'special_requests' not in restaurant_columns:
            print("   Adding special_requests to restaurant_reservation")
            op.add_column('restaurant_reservation', sa.Column('special_requests', sa.Text(), nullable=True))
    else:
        print("   ⚠️  restaurant_reservation table not found - will be created by earlier migrations")

    # Check existing columns for tour_reservation table
    if 'tour_reservation' in inspector.get_table_names():
        tour_columns = [col['name'] for col in inspector.get_columns('tour_reservation')]

        # Add columns to tour_reservation table (idempotent - only if they don't exist)
        if 'first_name' not in tour_columns:
            print("   Adding first_name to tour_reservation")
            op.add_column('tour_reservation', sa.Column('first_name', sa.String(length=100), nullable=False, server_default=''))
        if 'last_name' not in tour_columns:
            print("   Adding last_name to tour_reservation")
            op.add_column('tour_reservation', sa.Column('last_name', sa.String(length=100), nullable=False, server_default=''))
        if 'email' not in tour_columns:
            print("   Adding email to tour_reservation")
            op.add_column('tour_reservation', sa.Column('email', sa.String(length=255), nullable=False, server_default=''))
        if 'phone' not in tour_columns:
            print("   Adding phone to tour_reservation")
            op.add_column('tour_reservation', sa.Column('phone', sa.String(length=50), nullable=False, server_default=''))
        if 'special_requests' not in tour_columns:
            print("   Adding special_requests to tour_reservation")
            op.add_column('tour_reservation', sa.Column('special_requests', sa.Text(), nullable=True))
    else:
        print("   ⚠️  tour_reservation table not found - will be created by earlier migrations")

    print("✅ Migration 20251118000000 completed successfully")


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
