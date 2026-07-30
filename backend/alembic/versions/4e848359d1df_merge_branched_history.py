"""merge branched history

Revision ID: 4e848359d1df
Revises: a9065b29610b, c5570e8a7f5c
Create Date: 2025-10-26 19:47:06.518968

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = '4e848359d1df'
down_revision: Union[str, Sequence[str], None] = ('a9065b29610b', 'c5570e8a7f5c')
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    pass


def downgrade() -> None:
    """Downgrade schema."""
    pass
