"""add_capacity_and_duration_to_restaurant_opening_hours

Revision ID: 96f51f906575
Revises: b1c2d3e4f5g6
Create Date: 2025-11-08 20:00:46.229387

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = '96f51f906575'
down_revision: Union[str, Sequence[str], None] = 'b1c2d3e4f5g6'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    # Add capacity and duration columns to restaurant_opening_hours
    # SQLite doesn't support ALTER COLUMN, so we add with default values
    # For SQLite, we need to use batch_alter_table or handle it differently
    from alembic import op
    from sqlalchemy import inspect
    
    # Check if columns already exist
    conn = op.get_bind()
    inspector = inspect(conn)
    columns = [col['name'] for col in inspector.get_columns('restaurant_opening_hours')]
    
    if 'capacity' not in columns:
        op.add_column('restaurant_opening_hours', sa.Column('capacity', sa.Integer(), nullable=True, server_default='50'))
    if 'duration' not in columns:
        op.add_column('restaurant_opening_hours', sa.Column('duration', sa.Integer(), nullable=True, server_default='1'))
    
    # Set default values for existing rows (capacity=50, duration=1 hour)
    op.execute("UPDATE restaurant_opening_hours SET capacity = 50 WHERE capacity IS NULL")
    op.execute("UPDATE restaurant_opening_hours SET duration = 1 WHERE duration IS NULL")
    
    # For SQLite, we can't change nullability directly, but since we set defaults,
    # the columns will effectively be NOT NULL for new rows
    # Existing code should handle this by always providing values


def downgrade() -> None:
    """Downgrade schema."""
    op.drop_column('restaurant_opening_hours', 'duration')
    op.drop_column('restaurant_opening_hours', 'capacity')
