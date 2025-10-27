"""add establishment_videos table

Revision ID: f875e0bbec3e
Revises: 4e848359d1df
Create Date: 2025-10-27 01:36:38.383713

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'f875e0bbec3e'
down_revision: Union[str, Sequence[str], None] = '4e848359d1df'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    op.create_table(
        'establishment_videos',
        sa.Column('id', sa.Integer(), autoincrement=True, nullable=False),
        sa.Column('establishment_id', sa.Integer(), nullable=False),
        sa.Column('video_url', sa.String(length=500), nullable=False),
        sa.Column('original_filename', sa.String(length=255), nullable=False),
        sa.Column('file_size', sa.Integer(), nullable=False),
        sa.Column('mime_type', sa.String(length=100), nullable=False),
        sa.Column('duration', sa.Integer(), nullable=False),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.ForeignKeyConstraint(['establishment_id'], ['establishments.id'], ondelete='CASCADE'),
        sa.PrimaryKeyConstraint('id')
    )
    op.create_index(op.f('ix_establishment_videos_establishment_id'), 'establishment_videos', ['establishment_id'], unique=False)


def downgrade() -> None:
    """Downgrade schema."""
    op.drop_index(op.f('ix_establishment_videos_establishment_id'), table_name='establishment_videos')
    op.drop_table('establishment_videos')
