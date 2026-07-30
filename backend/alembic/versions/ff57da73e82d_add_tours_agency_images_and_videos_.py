"""add tours agency images and videos tables

Revision ID: ff57da73e82d
Revises: d1e2f3a4b5c6
Create Date: 2025-11-12 21:18:22.900078

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'ff57da73e82d'
down_revision: Union[str, Sequence[str], None] = 'd1e2f3a4b5c6'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Create tours_agency_images and tours_agency_videos tables."""
    # Create tours_agency_images table
    op.create_table(
        'tours_agency_images',
        sa.Column('id', sa.Integer(), nullable=False),
        sa.Column('tours_agency_id', sa.Integer(), nullable=False),
        sa.Column('image_url', sa.String(length=500), nullable=False),
        sa.Column('original_filename', sa.String(length=255), nullable=False),
        sa.Column('file_size', sa.Integer(), nullable=False),
        sa.Column('mime_type', sa.String(length=100), nullable=False),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('(CURRENT_TIMESTAMP)'), nullable=False),
        sa.ForeignKeyConstraint(['tours_agency_id'], ['tours_agency.id'], ondelete='CASCADE'),
        sa.PrimaryKeyConstraint('id')
    )
    
    # Create tours_agency_videos table
    op.create_table(
        'tours_agency_videos',
        sa.Column('id', sa.Integer(), nullable=False),
        sa.Column('tours_agency_id', sa.Integer(), nullable=False),
        sa.Column('video_url', sa.String(length=500), nullable=False),
        sa.Column('original_filename', sa.String(length=255), nullable=False),
        sa.Column('file_size', sa.Integer(), nullable=False),
        sa.Column('mime_type', sa.String(length=100), nullable=False),
        sa.Column('duration', sa.Integer(), nullable=False),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('(CURRENT_TIMESTAMP)'), nullable=False),
        sa.ForeignKeyConstraint(['tours_agency_id'], ['tours_agency.id'], ondelete='CASCADE'),
        sa.PrimaryKeyConstraint('id')
    )


def downgrade() -> None:
    """Drop tours_agency_images and tours_agency_videos tables."""
    op.drop_table('tours_agency_videos')
    op.drop_table('tours_agency_images')
