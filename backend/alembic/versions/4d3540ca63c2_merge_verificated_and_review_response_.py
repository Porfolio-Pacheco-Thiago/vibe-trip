"""merge verificated and review_response heads

Revision ID: 4d3540ca63c2
Revises: 021cd2fa08cc, ffdd90ccf6ff
Create Date: 2025-11-24 01:22:42.721018

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = '4d3540ca63c2'
down_revision: Union[str, Sequence[str], None] = ('021cd2fa08cc', 'ffdd90ccf6ff')
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    pass


def downgrade() -> None:
    """Downgrade schema."""
    pass
