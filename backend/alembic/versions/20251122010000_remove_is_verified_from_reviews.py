"""remove is_verified from reviews

Revision ID: 20251122010000
Revises: 20251122000000
Create Date: 2025-11-22 01:00:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = '20251122010000'
down_revision: Union[str, None] = '20251122000000'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Remove is_verified column from reviews table.

    Verification status is now computed dynamically based on reservation date.
    """
    # Drop is_verified column
    op.drop_column('reviews', 'is_verified')


def downgrade() -> None:
    """Re-add is_verified column to reviews table."""
    # Add is_verified column back (default False)
    op.add_column(
        'reviews',
        sa.Column('is_verified', sa.Boolean(), nullable=False, server_default='false')
    )
