"""merge multiple heads

Revision ID: fad73eef530b
Revises: 02f0c49337c6, 96a7a85dd847, b35276999d53
Create Date: 2025-10-26 05:33:55.847775

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'fad73eef530b'
down_revision: Union[str, Sequence[str], None] = ('02f0c49337c6', '96a7a85dd847', 'b35276999d53')
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    pass


def downgrade() -> None:
    """Downgrade schema."""
    pass
