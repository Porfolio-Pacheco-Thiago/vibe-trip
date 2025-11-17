"""add_review_likes_table

Revision ID: 9aef57383db6
Revises: ab096a4688b2
Create Date: 2025-11-17 00:54:12.653564

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = '9aef57383db6'
down_revision: Union[str, Sequence[str], None] = 'ab096a4688b2'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    # Create review_likes table
    op.create_table('review_likes',
    sa.Column('id', sa.Integer(), autoincrement=True, nullable=False),
    sa.Column('tourist_id', sa.Integer(), nullable=False),
    sa.Column('review_id', sa.Integer(), nullable=False),
    sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('(CURRENT_TIMESTAMP)'), nullable=False),
    sa.ForeignKeyConstraint(['review_id'], ['reviews.id'], ondelete='CASCADE'),
    sa.ForeignKeyConstraint(['tourist_id'], ['tourists.id'], ondelete='CASCADE'),
    sa.PrimaryKeyConstraint('id'),
    sa.UniqueConstraint('tourist_id', 'review_id', name='unique_tourist_review_like')
    )
    op.create_index(op.f('ix_review_likes_review_id'), 'review_likes', ['review_id'], unique=False)
    op.create_index(op.f('ix_review_likes_tourist_id'), 'review_likes', ['tourist_id'], unique=False)


def downgrade() -> None:
    """Downgrade schema."""
    # Drop review_likes table
    op.drop_index(op.f('ix_review_likes_tourist_id'), table_name='review_likes')
    op.drop_index(op.f('ix_review_likes_review_id'), table_name='review_likes')
    op.drop_table('review_likes')
