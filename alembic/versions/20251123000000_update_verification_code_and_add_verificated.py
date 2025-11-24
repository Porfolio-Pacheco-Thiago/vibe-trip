"""update verification_code to 6 chars and add verificated field

Revision ID: 20251123000000
Revises: 20251122020000
Create Date: 2025-11-23 00:00:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = '20251123000000'
down_revision: Union[str, None] = '20251122020000'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Update verification_code to 6 characters and add verificated field.
    
    Changes:
    - verification_code: String(4) -> String(6), nullable=True -> nullable=False
    - Add verificated boolean field (default=False) to both reservation tables
    """
    from sqlalchemy import inspect, text
    
    bind = op.get_bind()
    is_sqlite = bind.dialect.name == 'sqlite'
    
    # Update tour_reservation table
    # First, drop the unique index on verification_code if it exists
    # Use raw SQL with IF EXISTS to avoid breaking PostgreSQL transactions
    op.execute("DROP INDEX IF EXISTS ix_tour_reservation_verification_code")
    
    # Update verification_code column: change length and make it non-nullable
    # For existing NULL values, generate unique placeholder codes (shouldn't happen in practice)
    # Use database-specific syntax for SQLite vs PostgreSQL
    if is_sqlite:
        # SQLite: Use a simpler approach with a temporary table
        op.execute("""
            CREATE TEMPORARY TABLE temp_tour_codes AS
            SELECT 
                id,
                'P' || 
                SUBSTR('0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ', ((row_num / 1296) % 36) + 1, 1) ||
                SUBSTR('0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ', ((row_num / 36) % 36) + 1, 1) ||
                SUBSTR('0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ', (row_num % 36) + 1, 1) ||
                SUBSTR('0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ', ((row_num / 46656) % 36) + 1, 1) ||
                SUBSTR('0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ', ((row_num / 1679616) % 36) + 1, 1) as new_code
            FROM (
                SELECT id, ROW_NUMBER() OVER (ORDER BY id) - 1 as row_num
                FROM tour_reservation
                WHERE verification_code IS NULL
            )
        """)
        op.execute("""
            UPDATE tour_reservation
            SET verification_code = (SELECT new_code FROM temp_tour_codes WHERE temp_tour_codes.id = tour_reservation.id)
            WHERE verification_code IS NULL
        """)
        op.execute("DROP TABLE temp_tour_codes")
    else:
        # PostgreSQL: Use UPDATE ... FROM syntax with SUBSTR
        op.execute("""
            WITH numbered_nulls AS (
                SELECT id,
                       ROW_NUMBER() OVER (ORDER BY id) - 1 as row_num
                FROM tour_reservation 
                WHERE verification_code IS NULL
            ),
            encoded_codes AS (
                SELECT 
                    nn.id,
                    'P' || 
                    SUBSTR('0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ', ((nn.row_num / 1296) % 36)::INTEGER + 1, 1) ||
                    SUBSTR('0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ', ((nn.row_num / 36) % 36)::INTEGER + 1, 1) ||
                    SUBSTR('0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ', (nn.row_num % 36)::INTEGER + 1, 1) ||
                    SUBSTR('0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ', ((nn.row_num / 46656) % 36)::INTEGER + 1, 1) ||
                    SUBSTR('0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ', ((nn.row_num / 1679616) % 36)::INTEGER + 1, 1) as new_code
                FROM numbered_nulls nn
            )
            UPDATE tour_reservation tr
            SET verification_code = ec.new_code
            FROM encoded_codes ec
            WHERE tr.id = ec.id
        """)
    
    # SQLite doesn't support ALTER COLUMN, so we skip it for SQLite
    # The data is already correct (no NULLs), and new rows will use the model's default
    if not is_sqlite:
        op.alter_column(
            'tour_reservation',
            'verification_code',
            existing_type=sa.String(length=4),
            type_=sa.String(length=6),
            nullable=False,
            existing_nullable=True
        )
    
    # Recreate the unique index
    op.create_index(
        'ix_tour_reservation_verification_code',
        'tour_reservation',
        ['verification_code'],
        unique=True
    )
    
    # Add verificated field
    op.add_column(
        'tour_reservation',
        sa.Column('verificated', sa.Boolean(), nullable=False, server_default='false')
    )
    
    # Update restaurant_reservation table
    # First, drop the unique index on verification_code if it exists
    # Use raw SQL with IF EXISTS to avoid breaking PostgreSQL transactions
    op.execute("DROP INDEX IF EXISTS ix_restaurant_reservation_verification_code")
    
    # Update verification_code column: change length and make it non-nullable
    # For existing NULL values, generate unique placeholder codes (shouldn't happen in practice)
    # Use database-specific syntax for SQLite vs PostgreSQL
    if is_sqlite:
        # SQLite: Use a simpler approach with a temporary table
        op.execute("""
            CREATE TEMPORARY TABLE temp_restaurant_codes AS
            SELECT 
                id,
                'P' || 
                SUBSTR('0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ', ((row_num / 1296) % 36) + 1, 1) ||
                SUBSTR('0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ', ((row_num / 36) % 36) + 1, 1) ||
                SUBSTR('0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ', (row_num % 36) + 1, 1) ||
                SUBSTR('0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ', ((row_num / 46656) % 36) + 1, 1) ||
                SUBSTR('0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ', ((row_num / 1679616) % 36) + 1, 1) as new_code
            FROM (
                SELECT id, ROW_NUMBER() OVER (ORDER BY id) - 1 as row_num
                FROM restaurant_reservation
                WHERE verification_code IS NULL
            )
        """)
        op.execute("""
            UPDATE restaurant_reservation
            SET verification_code = (SELECT new_code FROM temp_restaurant_codes WHERE temp_restaurant_codes.id = restaurant_reservation.id)
            WHERE verification_code IS NULL
        """)
        op.execute("DROP TABLE temp_restaurant_codes")
    else:
        # PostgreSQL: Use UPDATE ... FROM syntax with SUBSTR
        op.execute("""
            WITH numbered_nulls AS (
                SELECT id,
                       ROW_NUMBER() OVER (ORDER BY id) - 1 as row_num
                FROM restaurant_reservation 
                WHERE verification_code IS NULL
            ),
            encoded_codes AS (
                SELECT 
                    nn.id,
                    'P' || 
                    SUBSTR('0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ', ((nn.row_num / 1296) % 36)::INTEGER + 1, 1) ||
                    SUBSTR('0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ', ((nn.row_num / 36) % 36)::INTEGER + 1, 1) ||
                    SUBSTR('0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ', (nn.row_num % 36)::INTEGER + 1, 1) ||
                    SUBSTR('0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ', ((nn.row_num / 46656) % 36)::INTEGER + 1, 1) ||
                    SUBSTR('0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ', ((nn.row_num / 1679616) % 36)::INTEGER + 1, 1) as new_code
                FROM numbered_nulls nn
            )
            UPDATE restaurant_reservation rr
            SET verification_code = ec.new_code
            FROM encoded_codes ec
            WHERE rr.id = ec.id
        """)
    
    # SQLite doesn't support ALTER COLUMN, so we skip it for SQLite
    # The data is already correct (no NULLs), and new rows will use the model's default
    if not is_sqlite:
        op.alter_column(
            'restaurant_reservation',
            'verification_code',
            existing_type=sa.String(length=4),
            type_=sa.String(length=6),
            nullable=False,
            existing_nullable=True
        )
    
    # Recreate the unique index
    op.create_index(
        'ix_restaurant_reservation_verification_code',
        'restaurant_reservation',
        ['verification_code'],
        unique=True
    )
    
    # Add verificated field
    op.add_column(
        'restaurant_reservation',
        sa.Column('verificated', sa.Boolean(), nullable=False, server_default='false')
    )


def downgrade() -> None:
    """Revert verification_code changes and remove verificated field."""
    # Remove verificated field from tour_reservation
    op.drop_column('tour_reservation', 'verificated')
    
    # Revert verification_code changes for tour_reservation
    op.drop_index('ix_tour_reservation_verification_code', table_name='tour_reservation')
    op.alter_column(
        'tour_reservation',
        'verification_code',
        existing_type=sa.String(length=6),
        type_=sa.String(length=4),
        nullable=True,
        existing_nullable=False
    )
    op.create_index(
        'ix_tour_reservation_verification_code',
        'tour_reservation',
        ['verification_code'],
        unique=True
    )
    
    # Remove verificated field from restaurant_reservation
    op.drop_column('restaurant_reservation', 'verificated')
    
    # Revert verification_code changes for restaurant_reservation
    op.drop_index('ix_restaurant_reservation_verification_code', table_name='restaurant_reservation')
    op.alter_column(
        'restaurant_reservation',
        'verification_code',
        existing_type=sa.String(length=6),
        type_=sa.String(length=4),
        nullable=True,
        existing_nullable=False
    )
    op.create_index(
        'ix_restaurant_reservation_verification_code',
        'restaurant_reservation',
        ['verification_code'],
        unique=True
    )

