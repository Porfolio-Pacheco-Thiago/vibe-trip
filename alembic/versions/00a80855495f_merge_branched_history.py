"""merge branched history

Revision ID: 00a80855495f
Revises: 02f0c49337c6, 96a7a85dd847, b35276999d53
Create Date: 2025-10-26 12:32:41.563982

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = '00a80855495f'
down_revision: Union[str, Sequence[str], None] = ('02f0c49337c6', '96a7a85dd847', 'b35276999d53')
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    pass


def downgrade() -> None:
    """Downgrade schema."""
    pass
