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
    # For SQLite compatibility, add columns with server_default and nullable=False
    # SQLite doesn't support ALTER COLUMN, so we can't remove the default later
    # Keeping server_default='' is fine for this use case
    op.add_column('tourists', sa.Column('first_name', sa.String(length=100), nullable=False, server_default=''))
    op.add_column('tourists', sa.Column('last_name', sa.String(length=100), nullable=False, server_default=''))


def downgrade() -> None:
    """Remove first_name and last_name columns from tourists table."""
    with op.batch_alter_table('tourists', schema=None) as batch_op:
        batch_op.drop_column('last_name')
        batch_op.drop_column('first_name')
