"""add_verified_and_unverified_review_counts_to_restaurants_and_tours

Revision ID: 9aa9e58ba80b
Revises: 9aef57383db6
Create Date: 2025-11-16 22:39:03.923819

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = '9aa9e58ba80b'
down_revision: Union[str, Sequence[str], None] = '9aef57383db6'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    op.add_column('restaurants', sa.Column('verified_reviews_count', sa.Integer(), nullable=False, server_default='0'))
    op.add_column('restaurants', sa.Column('unverified_reviews_count', sa.Integer(), nullable=False, server_default='0'))
    op.add_column('tours', sa.Column('verified_reviews_count', sa.Integer(), nullable=False, server_default='0'))
    op.add_column('tours', sa.Column('unverified_reviews_count', sa.Integer(), nullable=False, server_default='0'))


def downgrade() -> None:
    """Downgrade schema."""
    op.drop_column('tours', 'unverified_reviews_count')
    op.drop_column('tours', 'verified_reviews_count')
    op.drop_column('restaurants', 'unverified_reviews_count')
    op.drop_column('restaurants', 'verified_reviews_count')
