"""new migration

Revision ID: b45db3282c75
Revises: 93bbedb0bb37
Create Date: 2025-10-28 17:04:52.170943

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'b45db3282c75'
down_revision: Union[str, Sequence[str], None] = '93bbedb0bb37'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    pass


def downgrade() -> None:
    """Downgrade schema."""
    pass
