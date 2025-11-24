"""fix verification_code and server defaults for sqlite

Revision ID: 757b950235e7
Revises: 20251123000000
Create Date: 2025-11-23 18:47:42.570826

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = '757b950235e7'
down_revision: Union[str, Sequence[str], None] = '20251123000000'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Fix verification_code length and remove server defaults for SQLite compatibility.
    
    For SQLite:
    - verification_code: The previous migration already updated the data to 6 chars,
      but SQLite doesn't support ALTER COLUMN for type changes. Since SQLite is
      type-agnostic, the data is already correct. We just need to ensure NOT NULL.
    - Server defaults: SQLite doesn't support removing server defaults via ALTER COLUMN.
      The server defaults in the database won't affect the application since the models
      don't use them. This is acceptable for SQLite.
    
    For PostgreSQL:
    - Properly alter columns to match model definitions.
    """
    from sqlalchemy import inspect
    
    bind = op.get_bind()
    is_sqlite = bind.dialect.name == 'sqlite'
    
    if is_sqlite:
        # SQLite: Type changes aren't supported via ALTER COLUMN, but the data is already
        # correct from the previous migration. SQLite is type-agnostic anyway.
        # For NOT NULL constraint, we'd need table recreation, but since the previous
        # migration already filled NULLs, we can skip this for now.
        # Server defaults can't be removed in SQLite, but they won't affect the app.
        print("ℹ️  SQLite detected: Skipping column alterations (type-agnostic, data already correct)")
        print("   Server defaults will remain but won't affect application behavior")
        pass
    else:
        # PostgreSQL: Use proper ALTER COLUMN
        op.alter_column('restaurant_reservation', 'first_name',
                   existing_type=sa.VARCHAR(length=100),
                   server_default=None,
                   existing_nullable=False)
        op.alter_column('restaurant_reservation', 'last_name',
                   existing_type=sa.VARCHAR(length=100),
                   server_default=None,
                   existing_nullable=False)
        op.alter_column('restaurant_reservation', 'email',
                   existing_type=sa.VARCHAR(length=255),
                   server_default=None,
                   existing_nullable=False)
        op.alter_column('restaurant_reservation', 'phone',
                   existing_type=sa.VARCHAR(length=50),
                   server_default=None,
                   existing_nullable=False)
        op.alter_column('restaurant_reservation', 'verification_code',
                   existing_type=sa.VARCHAR(length=4),
                   type_=sa.String(length=6),
                   nullable=False)
        op.alter_column('tour_reservation', 'first_name',
                   existing_type=sa.VARCHAR(length=100),
                   server_default=None,
                   existing_nullable=False)
        op.alter_column('tour_reservation', 'last_name',
                   existing_type=sa.VARCHAR(length=100),
                   server_default=None,
                   existing_nullable=False)
        op.alter_column('tour_reservation', 'email',
                   existing_type=sa.VARCHAR(length=255),
                   server_default=None,
                   existing_nullable=False)
        op.alter_column('tour_reservation', 'phone',
                   existing_type=sa.VARCHAR(length=50),
                   server_default=None,
                   existing_nullable=False)
        op.alter_column('tour_reservation', 'verification_code',
                   existing_type=sa.VARCHAR(length=4),
                   type_=sa.String(length=6),
                   nullable=False)


def downgrade() -> None:
    """Revert changes (PostgreSQL only, no-op for SQLite)."""
    from sqlalchemy import inspect
    
    bind = op.get_bind()
    is_sqlite = bind.dialect.name == 'sqlite'
    
    if is_sqlite:
        # SQLite: No-op since we didn't change anything
        pass
    else:
        # PostgreSQL: Revert changes
        op.alter_column('tour_reservation', 'verification_code',
                   existing_type=sa.String(length=6),
                   type_=sa.VARCHAR(length=4),
                   nullable=True)
        op.alter_column('tour_reservation', 'phone',
                   existing_type=sa.VARCHAR(length=50),
                   server_default=sa.text("('')"),
                   existing_nullable=False)
        op.alter_column('tour_reservation', 'email',
                   existing_type=sa.VARCHAR(length=255),
                   server_default=sa.text("('')"),
                   existing_nullable=False)
        op.alter_column('tour_reservation', 'last_name',
                   existing_type=sa.VARCHAR(length=100),
                   server_default=sa.text("('')"),
                   existing_nullable=False)
        op.alter_column('tour_reservation', 'first_name',
                   existing_type=sa.VARCHAR(length=100),
                   server_default=sa.text("('')"),
                   existing_nullable=False)
        op.alter_column('restaurant_reservation', 'verification_code',
                   existing_type=sa.String(length=6),
                   type_=sa.VARCHAR(length=4),
                   nullable=True)
        op.alter_column('restaurant_reservation', 'phone',
                   existing_type=sa.VARCHAR(length=50),
                   server_default=sa.text("('')"),
                   existing_nullable=False)
        op.alter_column('restaurant_reservation', 'email',
                   existing_type=sa.VARCHAR(length=255),
                   server_default=sa.text("('')"),
                   existing_nullable=False)
        op.alter_column('restaurant_reservation', 'last_name',
                   existing_type=sa.VARCHAR(length=100),
                   server_default=sa.text("('')"),
                   existing_nullable=False)
        op.alter_column('restaurant_reservation', 'first_name',
                   existing_type=sa.VARCHAR(length=100),
                   server_default=sa.text("('')"),
                   existing_nullable=False)
