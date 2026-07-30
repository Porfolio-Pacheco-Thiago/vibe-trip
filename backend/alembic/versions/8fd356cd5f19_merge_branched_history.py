"""merge branched history

Revision ID: 8fd356cd5f19
Revises: 1cb221d61c27
Create Date: 2025-11-07 20:25:42.304190

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = '8fd356cd5f19'
down_revision: Union[str, Sequence[str], None] = '1cb221d61c27'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    pass


def downgrade() -> None:
    """Downgrade schema."""
    pass
