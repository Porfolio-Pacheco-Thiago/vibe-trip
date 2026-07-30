"""merge activity images and videos heads

Revision ID: c589517c8e46
Revises: 43587e7adbb6, 703949e4ba7d
Create Date: 2025-11-02 01:08:23.590353

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'c589517c8e46'
down_revision: Union[str, Sequence[str], None] = ('43587e7adbb6', '703949e4ba7d')
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    pass


def downgrade() -> None:
    """Downgrade schema."""
    pass
