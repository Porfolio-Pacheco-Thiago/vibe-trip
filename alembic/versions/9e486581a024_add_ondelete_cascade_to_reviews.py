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
    with op.batch_alter_table('reviews',
        recreate='always',
        copy_from=sa.Table(
            'reviews',
            sa.MetaData(),
            sa.Column('id', sa.Integer(), nullable=False),
            sa.Column('title', sa.String(length=200), nullable=False),
            sa.Column('description', sa.Text(), nullable=False),
            sa.Column('rating', sa.Integer(), nullable=False),
            sa.Column('tourist_id', sa.Integer(), nullable=False),
            sa.Column('restaurant_id', sa.Integer(), nullable=True),
            sa.Column('tour_id', sa.Integer(), nullable=True),
            sa.Column('restaurant_reservation_id', sa.Integer(), nullable=True),
            sa.Column('tour_reservation_id', sa.Integer(), nullable=True),
            sa.Column('likes', sa.Integer(), nullable=False),
            sa.Column('created_at', sa.DateTime(), nullable=False),
            sa.Column('updated_at', sa.DateTime(), nullable=True),
        ),
    ) as batch_op:
        batch_op.create_foreign_key(
            'fk_reviews_tourist_id_tourists', 'tourists',
            ['tourist_id'], ['id'], ondelete='CASCADE'
        )

def downgrade() -> None:
    """Downgrade schema."""
    with op.batch_alter_table('reviews',
        recreate='always',
        copy_from=sa.Table(
            'reviews',
            sa.MetaData(),
            sa.Column('id', sa.Integer(), nullable=False),
            sa.Column('title', sa.String(length=200), nullable=False),
            sa.Column('description', sa.Text(), nullable=False),
            sa.Column('rating', sa.Integer(), nullable=False),
            sa.Column('tourist_id', sa.Integer(), nullable=False),
            sa.Column('restaurant_id', sa.Integer(), nullable=True),
            sa.Column('tour_id', sa.Integer(), nullable=True),
            sa.Column('restaurant_reservation_id', sa.Integer(), nullable=True),
            sa.Column('tour_reservation_id', sa.Integer(), nullable=True),
            sa.Column('likes', sa.Integer(), nullable=False),
            sa.Column('created_at', sa.DateTime(), nullable=False),
            sa.Column('updated_at', sa.DateTime(), nullable=True),
        ),
    ) as batch_op:
        batch_op.create_foreign_key(
            'fk_reviews_tourist_id_tourists', 'tourists',
            ['tourist_id'], ['id']
        )
