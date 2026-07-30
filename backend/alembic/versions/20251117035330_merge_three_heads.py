"""merge three migration heads

Revision ID: 20251117035330
Revises: 20251117032538, acb9cb8b5c2e, b1c2d3e4f5g6
Create Date: 2025-11-17 03:53:30.887835

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = '20251117035330'
down_revision: Union[str, Sequence[str], None] = ('20251117032538', 'acb9cb8b5c2e', 'b1c2d3e4f5g6')
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Merge multiple migration heads - no schema changes needed."""
    pass


def downgrade() -> None:
    """Downgrade - no schema changes to revert."""
    pass
