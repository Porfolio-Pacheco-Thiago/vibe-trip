"""merge heads

Revision ID: 5324fb74b18c
Revises: d1e2f3a4b5c6, ff57da73e82d
Create Date: 2025-11-13 21:49:52.367139

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = '5324fb74b18c'
down_revision: Union[str, Sequence[str], None] = ('d1e2f3a4b5c6', 'ff57da73e82d')
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    pass


def downgrade() -> None:
    """Downgrade schema."""
    pass
