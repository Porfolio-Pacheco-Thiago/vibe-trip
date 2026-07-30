"""merge heads

Revision ID: 8b53a28d9dd0
Revises: 728d0deb3647, d268a97d16b8
Create Date: 2025-10-19 15:55:03.570633

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = '8b53a28d9dd0'
down_revision: Union[str, Sequence[str], None] = ('728d0deb3647', 'd268a97d16b8')
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    pass


def downgrade() -> None:
    """Downgrade schema."""
    pass
