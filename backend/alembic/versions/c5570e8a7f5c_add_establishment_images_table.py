"""add establishment_images table

Revision ID: c5570e8a7f5c
Revises: fad73eef530b
Create Date: 2025-10-26 05:34:02.982528

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'c5570e8a7f5c'
down_revision: Union[str, Sequence[str], None] = 'fad73eef530b'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    op.create_table(
        'establishment_images',
        sa.Column('id', sa.Integer(), autoincrement=True, nullable=False),
        sa.Column('establishment_id', sa.Integer(), nullable=False),
        sa.Column('image_url', sa.String(length=500), nullable=False),
        sa.Column('original_filename', sa.String(length=255), nullable=False),
        sa.Column('file_size', sa.Integer(), nullable=False),
        sa.Column('mime_type', sa.String(length=100), nullable=False),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.ForeignKeyConstraint(['establishment_id'], ['establishments.id'], ondelete='CASCADE'),
        sa.PrimaryKeyConstraint('id')
    )
    op.create_index(op.f('ix_establishment_images_establishment_id'), 'establishment_images', ['establishment_id'], unique=False)


def downgrade() -> None:
    """Downgrade schema."""
    op.drop_index(op.f('ix_establishment_images_establishment_id'), table_name='establishment_images')
    op.drop_table('establishment_images')
