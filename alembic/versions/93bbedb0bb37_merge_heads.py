"""merge heads

Revision ID: 93bbedb0bb37
Revises: 5467480d5939, e69d07040e99
Create Date: 2025-10-28 17:04:26.342854

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = '93bbedb0bb37'
down_revision: Union[str, Sequence[str], None] = ('5467480d5939', 'e69d07040e99')
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    pass


def downgrade() -> None:
    """Downgrade schema."""
    pass
