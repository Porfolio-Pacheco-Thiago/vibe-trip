"""add_ondelete_cascade_to_reviews

Revision ID: 9e486581a024
Revises: 9aa9e58ba80b
Create Date: 2025-11-16 22:48:56.304703

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = '9e486581a024'
down_revision: Union[str, Sequence[str], None] = '9aa9e58ba80b'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    # Drop existing foreign key constraint
    op.drop_constraint('reviews_tourist_id_fkey', 'reviews', type_='foreignkey')
    
    # Recreate with CASCADE
    op.create_foreign_key(
        'reviews_tourist_id_fkey', 'reviews', 'tourists',
        ['tourist_id'], ['id'], ondelete='CASCADE'
    )

def downgrade() -> None:
    """Downgrade schema."""
    # Drop CASCADE foreign key constraint
    op.drop_constraint('reviews_tourist_id_fkey', 'reviews', type_='foreignkey')
    
    # Recreate without CASCADE
    op.create_foreign_key(
        'reviews_tourist_id_fkey', 'reviews', 'tourists',
        ['tourist_id'], ['id']
    )
