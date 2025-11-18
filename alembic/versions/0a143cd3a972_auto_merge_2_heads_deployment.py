"""auto_merge_2_heads_deployment

Revision ID: 0a143cd3a972
Revises: 20251118000000, dbaad42d5f23
Create Date: 2025-11-18 13:30:15.656184

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = '0a143cd3a972'
down_revision: Union[str, Sequence[str], None] = ('20251118000000', 'dbaad42d5f23')
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    pass


def downgrade() -> None:
    """Downgrade schema."""
    pass
