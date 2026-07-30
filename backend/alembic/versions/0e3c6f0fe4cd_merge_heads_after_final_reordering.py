"""Merge heads after final reordering

Revision ID: 0e3c6f0fe4cd
Revises: 20251117035330, 9e486581a024
Create Date: 2025-11-17 18:52:30.032787

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = '0e3c6f0fe4cd'
down_revision: Union[str, Sequence[str], None] = ('20251117035330', '9e486581a024')
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    pass


def downgrade() -> None:
    """Downgrade schema."""
    pass
