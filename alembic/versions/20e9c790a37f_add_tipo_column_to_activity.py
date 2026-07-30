"""add_tipo_column_to_activity

Revision ID: 20e9c790a37f
Revises: 2c113f54ba94
Create Date: 2025-10-20 23:09:12.661658

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = '20e9c790a37f'
down_revision: Union[str, Sequence[str], None] = '2c113f54ba94'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    from sqlalchemy import text

    # Create ENUM type first (PostgreSQL requirement)
    # Use raw SQL for better control across SQLite and PostgreSQL
    conn = op.get_bind()

    # Check if we're on PostgreSQL
    if conn.dialect.name == 'postgresql':
        # Create ENUM type if it doesn't exist
        conn.execute(text(
            "CREATE TYPE activitytype AS ENUM ('ALOJAMIENTO', 'EXPERIENCIA', 'CULINARIO')"
        ))

    # Now add the column using the ENUM type
    op.add_column('activity', sa.Column('tipo', sa.Enum('ALOJAMIENTO', 'EXPERIENCIA', 'CULINARIO', name='activitytype'), nullable=False, server_default='EXPERIENCIA'))


def downgrade() -> None:
    """Downgrade schema."""
    from sqlalchemy import text

    # Drop the column first
    op.drop_column('activity', 'tipo')

    # Then drop the ENUM type (PostgreSQL only)
    conn = op.get_bind()
    if conn.dialect.name == 'postgresql':
        conn.execute(text("DROP TYPE IF EXISTS activitytype"))
