"""merge branched history

Revision ID: 89faa8c67246
Revises: 8a609a3d0913
Create Date: 2025-11-07 20:27:19.100456

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = '89faa8c67246'
down_revision: Union[str, Sequence[str], None] = '8a609a3d0913'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    pass


def downgrade() -> None:
    """Downgrade schema."""
    pass
