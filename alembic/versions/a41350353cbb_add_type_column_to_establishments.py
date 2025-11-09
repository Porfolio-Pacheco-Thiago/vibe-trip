"""add_type_column_to_establishments

Revision ID: a41350353cbb
Revises: d3e9f2705687
Create Date: 2025-10-27 17:36:18.966917

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'a41350353cbb'
down_revision: Union[str, Sequence[str], None] = 'd3e9f2705687'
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
            "CREATE TYPE establishmenttype AS ENUM ('Actividad', 'Restaurante', 'Hospedaje')"
        ))

    # Now add the column using the ENUM type
    op.add_column('establishments', sa.Column('type', sa.Enum('Actividad', 'Restaurante', 'Hospedaje', name='establishmenttype'), nullable=True))


def downgrade() -> None:
    """Downgrade schema."""
    from sqlalchemy import text

    # Drop the column first
    op.drop_column('establishments', 'type')

    # Then drop the ENUM type (PostgreSQL only)
    conn = op.get_bind()
    if conn.dialect.name == 'postgresql':
        conn.execute(text("DROP TYPE IF EXISTS establishmenttype"))
