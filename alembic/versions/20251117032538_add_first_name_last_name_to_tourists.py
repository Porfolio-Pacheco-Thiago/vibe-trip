"""add first_name and last_name to tourists

Revision ID: 20251117032538
Revises: 23d888dc48bd, 9aa4dca596a5
Create Date: 2025-11-17 03:25:38.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = '20251117032538'
down_revision: Union[str, Sequence[str], None] = ('23d888dc48bd', '9aa4dca596a5')
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Add first_name and last_name columns to tourists table."""
    # Add columns as nullable first to handle existing rows
    op.add_column('tourists', sa.Column('first_name', sa.String(length=100), nullable=True))
    op.add_column('tourists', sa.Column('last_name', sa.String(length=100), nullable=True))
    
    # Update existing rows with default values
    op.execute("UPDATE tourists SET first_name = '' WHERE first_name IS NULL")
    op.execute("UPDATE tourists SET last_name = '' WHERE last_name IS NULL")
    
    # Now make the columns non-nullable using batch mode
    with op.batch_alter_table('tourists', schema=None) as batch_op:
        batch_op.alter_column('first_name', nullable=False)
        batch_op.alter_column('last_name', nullable=False)


def downgrade() -> None:
    """Remove first_name and last_name columns from tourists table."""
    with op.batch_alter_table('tourists', schema=None) as batch_op:
        batch_op.drop_column('last_name')
        batch_op.drop_column('first_name')
