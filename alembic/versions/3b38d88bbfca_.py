"""empty message

Revision ID: 3b38d88bbfca
Revises: 5324fb74b18c, 8d5aee2e399c
Create Date: 2025-11-13 23:26:09.493957

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = '3b38d88bbfca'
down_revision: Union[str, Sequence[str], None] = ('5324fb74b18c', '8d5aee2e399c')
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    pass


def downgrade() -> None:
    """Downgrade schema."""
    pass
