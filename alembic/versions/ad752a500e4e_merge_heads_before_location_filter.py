"""merge_heads_before_location_filter

Revision ID: ad752a500e4e
Revises: 57337b6aa0cb, c589517c8e46
Create Date: 2025-11-04 22:02:01.152606

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'ad752a500e4e'
down_revision: Union[str, Sequence[str], None] = ('57337b6aa0cb', 'c589517c8e46')
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    pass


def downgrade() -> None:
    """Downgrade schema."""
    pass
