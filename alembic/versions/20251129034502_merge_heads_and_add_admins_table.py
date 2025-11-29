"""merge heads and add admins table

Revision ID: 20251129034502
Revises: 20251124213432, cae3bef5416b
Create Date: 2025-11-29 03:45:02.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = '20251129034502'
down_revision: Union[str, Sequence[str], None] = ('20251124213432', 'cae3bef5416b')
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Create the admins table."""
    # Check if table already exists (idempotent migration)
    from sqlalchemy import inspect
    inspector = inspect(op.get_bind())
    
    if 'admins' not in inspector.get_table_names():
        op.create_table(
            'admins',
            sa.Column('id', sa.Integer(), autoincrement=True, nullable=False),
            sa.Column('username', sa.String(length=255), nullable=False),
            sa.Column('hashed_password', sa.String(length=255), nullable=False),
            sa.PrimaryKeyConstraint('id')
        )
        # Create unique index on username
        op.create_index('ix_admins_username', 'admins', ['username'], unique=True)


def downgrade() -> None:
    """Drop the admins table."""
    from sqlalchemy import inspect
    inspector = inspect(op.get_bind())
    
    if 'admins' in inspector.get_table_names():
        op.drop_index('ix_admins_username', table_name='admins')
        op.drop_table('admins')
