"""merge_heads

Revision ID: ab096a4688b2
Revises: 23d888dc48bd, 9aa4dca596a5
Create Date: 2025-11-17 00:52:47.709647

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'ab096a4688b2'
down_revision: Union[str, Sequence[str], None] = ('23d888dc48bd', '9aa4dca596a5')
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    pass


def downgrade() -> None:
    """Downgrade schema."""
    pass
