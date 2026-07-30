"""merge branched history

Revision ID: e69d07040e99
Revises: 0a8ecc902e32
Create Date: 2025-10-27 14:55:12.848669

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'e69d07040e99'
down_revision: Union[str, Sequence[str], None] = '0a8ecc902e32'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    pass


def downgrade() -> None:
    """Downgrade schema."""
    pass
