"""hotfix verificated column and 4char codes

Revision ID: 8f6bc72dffb3
Revises: 4d3540ca63c2
Create Date: 2025-11-24 04:45:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy import text


# revision identifiers, used by Alembic.
revision: str = '8f6bc72dffb3'
down_revision: Union[str, Sequence[str], None] = '4d3540ca63c2'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """
    Hotfix migration to ensure:
    1. verificated column exists in both reservation tables
    2. All NULL verification_code values are filled with 4-character codes
    """
    bind = op.get_bind()
    is_sqlite = bind.dialect.name == 'sqlite'

    # Check if verificated column exists, add if missing
    # This is idempotent - safe to run multiple times
    if not is_sqlite:
        # PostgreSQL: Check if column exists before adding
        result = bind.execute(text("""
            SELECT COUNT(*)
            FROM information_schema.columns
            WHERE table_name = 'restaurant_reservation'
            AND column_name = 'verificated'
        """))
        if result.scalar() == 0:
            print("Adding verificated column to restaurant_reservation...")
            op.add_column(
                'restaurant_reservation',
                sa.Column('verificated', sa.Boolean(), nullable=False, server_default='false')
            )

        result = bind.execute(text("""
            SELECT COUNT(*)
            FROM information_schema.columns
            WHERE table_name = 'tour_reservation'
            AND column_name = 'verificated'
        """))
        if result.scalar() == 0:
            print("Adding verificated column to tour_reservation...")
            op.add_column(
                'tour_reservation',
                sa.Column('verificated', sa.Boolean(), nullable=False, server_default='false')
            )

    # Fill NULL verification_code values with 4-character codes
    # Use a simpler approach: generate unique 4-character codes
    if not is_sqlite:
        # For restaurant_reservation
        bind.execute(text("""
            WITH numbered_nulls AS (
                SELECT id,
                       ROW_NUMBER() OVER (ORDER BY id) - 1 as row_num
                FROM restaurant_reservation
                WHERE verification_code IS NULL
            ),
            encoded_codes AS (
                SELECT
                    nn.id,
                    SUBSTR('0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ', ((nn.row_num / 36) % 36)::INTEGER + 1, 1) ||
                    SUBSTR('0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ', (nn.row_num % 36)::INTEGER + 1, 1) ||
                    SUBSTR('0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ', ((nn.row_num / 1296) % 36)::INTEGER + 1, 1) ||
                    SUBSTR('0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ', ((nn.row_num / 46656) % 36)::INTEGER + 1, 1) as new_code
                FROM numbered_nulls nn
            )
            UPDATE restaurant_reservation rr
            SET verification_code = ec.new_code
            FROM encoded_codes ec
            WHERE rr.id = ec.id
        """))

        # For tour_reservation
        bind.execute(text("""
            WITH numbered_nulls AS (
                SELECT id,
                       ROW_NUMBER() OVER (ORDER BY id) - 1 as row_num
                FROM tour_reservation
                WHERE verification_code IS NULL
            ),
            encoded_codes AS (
                SELECT
                    nn.id,
                    SUBSTR('0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ', ((nn.row_num / 36) % 36)::INTEGER + 1, 1) ||
                    SUBSTR('0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ', (nn.row_num % 36)::INTEGER + 1, 1) ||
                    SUBSTR('0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ', ((nn.row_num / 1296) % 36)::INTEGER + 1, 1) ||
                    SUBSTR('0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ', ((nn.row_num / 46656) % 36)::INTEGER + 1, 1) as new_code
                FROM numbered_nulls nn
            )
            UPDATE tour_reservation tr
            SET verification_code = ec.new_code
            FROM encoded_codes ec
            WHERE tr.id = ec.id
        """))
    else:
        # SQLite version
        bind.execute(text("""
            UPDATE restaurant_reservation
            SET verification_code = substr('0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ',
                                          (abs(random()) % 36) + 1, 1) ||
                                   substr('0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ',
                                          (abs(random()) % 36) + 1, 1) ||
                                   substr('0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ',
                                          (abs(random()) % 36) + 1, 1) ||
                                   substr('0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ',
                                          (abs(random()) % 36) + 1, 1)
            WHERE verification_code IS NULL
        """))

        bind.execute(text("""
            UPDATE tour_reservation
            SET verification_code = substr('0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ',
                                          (abs(random()) % 36) + 1, 1) ||
                                   substr('0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ',
                                          (abs(random()) % 36) + 1, 1) ||
                                   substr('0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ',
                                          (abs(random()) % 36) + 1, 1) ||
                                   substr('0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ',
                                          (abs(random()) % 36) + 1, 1)
            WHERE verification_code IS NULL
        """))


def downgrade() -> None:
    """No downgrade - this is a hotfix to ensure schema consistency."""
    pass
