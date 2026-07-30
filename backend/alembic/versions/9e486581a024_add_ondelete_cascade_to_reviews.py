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
    with op.batch_alter_table('reviews', schema=None) as batch_op:
        # Drop existing foreign key constraint
        batch_op.drop_constraint('fk_reviews_tourist_id_tourists', type_='foreignkey')
        
        # Recreate with CASCADE
        batch_op.create_foreign_key(
            'fk_reviews_tourist_id_tourists', 'tourists',
            ['tourist_id'], ['id'], ondelete='CASCADE'
        )

def downgrade() -> None:
    """Downgrade schema."""
    with op.batch_alter_table('reviews', schema=None) as batch_op:
        # Drop CASCADE foreign key constraint
        batch_op.drop_constraint('fk_reviews_tourist_id_tourists', type_='foreignkey')
        
        # Recreate without CASCADE
        batch_op.create_foreign_key(
            'fk_reviews_tourist_id_tourists', 'tourists',
            ['tourist_id'], ['id']
        )
