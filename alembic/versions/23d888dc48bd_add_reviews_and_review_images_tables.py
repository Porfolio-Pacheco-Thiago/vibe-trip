"""add_reviews_and_review_images_tables

Revision ID: 23d888dc48bd
Revises: ff57da73e82d
Create Date: 2025-11-14 18:25:10.750172

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = '23d888dc48bd'
down_revision: Union[str, Sequence[str], None] = 'ff57da73e82d'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    # Add score fields to restaurants table
    op.add_column('restaurants', sa.Column('verified_score', sa.Float(), nullable=True))
    op.add_column('restaurants', sa.Column('total_score', sa.Float(), nullable=True))
    
    # Add score fields to tours table
    op.add_column('tours', sa.Column('verified_score', sa.Numeric(3, 2), nullable=True))
    op.add_column('tours', sa.Column('total_score', sa.Numeric(3, 2), nullable=True))
    
    # Create reviews table
    op.create_table(
        'reviews',
        sa.Column('id', sa.Integer(), autoincrement=True, nullable=False),
        sa.Column('title', sa.String(200), nullable=False),
        sa.Column('description', sa.Text(), nullable=False),
        sa.Column('rating', sa.Integer(), nullable=False),
        sa.Column('tourist_id', sa.Integer(), nullable=False),
        sa.Column('restaurant_id', sa.Integer(), nullable=True),
        sa.Column('tour_id', sa.Integer(), nullable=True),
        sa.Column('restaurant_reservation_id', sa.Integer(), nullable=True),
        sa.Column('tour_reservation_id', sa.Integer(), nullable=True),
        sa.Column('likes', sa.Integer(), nullable=False, server_default='0'),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), nullable=True),
        sa.ForeignKeyConstraint(['tourist_id'], ['tourists.id'], name='fk_reviews_tourist_id_tourists'),
        sa.ForeignKeyConstraint(['restaurant_id'], ['restaurants.id'], ondelete='CASCADE'),
        sa.ForeignKeyConstraint(['tour_id'], ['tours.id'], ondelete='CASCADE'),
        sa.ForeignKeyConstraint(['restaurant_reservation_id'], ['restaurant_reservation.id'], ondelete='SET NULL'),
        sa.ForeignKeyConstraint(['tour_reservation_id'], ['tour_reservation.id'], ondelete='SET NULL'),
        sa.PrimaryKeyConstraint('id'),
        sa.UniqueConstraint('restaurant_reservation_id', name='uq_review_restaurant_reservation'),
        sa.UniqueConstraint('tour_reservation_id', name='uq_review_tour_reservation'),
    )
    op.create_index('ix_reviews_tourist_id', 'reviews', ['tourist_id'])
    op.create_index('ix_reviews_restaurant_id', 'reviews', ['restaurant_id'])
    op.create_index('ix_reviews_tour_id', 'reviews', ['tour_id'])
    op.create_index('ix_reviews_restaurant_reservation_id', 'reviews', ['restaurant_reservation_id'])
    op.create_index('ix_reviews_tour_reservation_id', 'reviews', ['tour_reservation_id'])
    
    # Create review_images table
    op.create_table(
        'review_images',
        sa.Column('id', sa.Integer(), autoincrement=True, nullable=False),
        sa.Column('review_id', sa.Integer(), nullable=False),
        sa.Column('image_url', sa.String(500), nullable=False),
        sa.Column('original_filename', sa.String(255), nullable=False),
        sa.Column('file_size', sa.Integer(), nullable=False),
        sa.Column('mime_type', sa.String(100), nullable=False),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.ForeignKeyConstraint(['review_id'], ['reviews.id'], ondelete='CASCADE'),
        sa.PrimaryKeyConstraint('id'),
    )
    op.create_index('ix_review_images_review_id', 'review_images', ['review_id'])


def downgrade() -> None:
    """Downgrade schema."""
    # Drop indexes and tables
    op.drop_index('ix_review_images_review_id', table_name='review_images')
    op.drop_table('review_images')
    
    op.drop_index('ix_reviews_tour_reservation_id', table_name='reviews')
    op.drop_index('ix_reviews_restaurant_reservation_id', table_name='reviews')
    op.drop_index('ix_reviews_tour_id', table_name='reviews')
    op.drop_index('ix_reviews_restaurant_id', table_name='reviews')
    op.drop_index('ix_reviews_tourist_id', table_name='reviews')
    op.drop_table('reviews')
    
    # Remove score columns
    op.drop_column('tours', 'total_score')
    op.drop_column('tours', 'verified_score')
    op.drop_column('restaurants', 'total_score')
    op.drop_column('restaurants', 'verified_score')
