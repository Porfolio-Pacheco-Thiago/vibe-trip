"""merge heads

Revision ID: ec4490ceb04d
Revises: 4e848359d1df, ab4202128eca
Create Date: 2025-10-26 22:23:50.108556

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'ec4490ceb04d'
down_revision: Union[str, Sequence[str], None] = ('4e848359d1df', 'ab4202128eca')
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    pass


def downgrade() -> None:
    """Downgrade schema."""
    pass
