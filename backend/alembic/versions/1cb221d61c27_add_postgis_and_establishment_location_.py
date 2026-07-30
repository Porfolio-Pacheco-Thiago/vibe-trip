"""add_establishment_location_index

Revision ID: 1cb221d61c27
Revises: ad752a500e4e
Create Date: 2025-11-04 22:02:10.962528

"""
from typing import Sequence, Union

from alembic import op


# revision identifiers, used by Alembic.
revision: str = '1cb221d61c27'
down_revision: Union[str, Sequence[str], None] = 'ad752a500e4e'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    # Create a composite index on latitude and longitude for establishments
    # This index will improve performance for bounding box queries
    op.create_index(
        'idx_establishments_lat_lng',
        'establishments',
        ['latitude', 'longitude'],
        unique=False
    )


def downgrade() -> None:
    """Downgrade schema."""
    # Drop the composite index
    op.drop_index('idx_establishments_lat_lng', table_name='establishments')
