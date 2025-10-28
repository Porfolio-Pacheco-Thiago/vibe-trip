"""new migration

Revision ID: 5467480d5939
Revises: 155075f5c846
Create Date: 2025-10-27 23:13:53.712499

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = '5467480d5939'
down_revision: Union[str, Sequence[str], None] = '155075f5c846'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    pass


def downgrade() -> None:
    """Downgrade schema."""
    pass
