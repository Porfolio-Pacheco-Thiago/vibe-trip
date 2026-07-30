"""change verification_code from 6 to 4 characters

Revision ID: 021cd2fa08cc
Revises: 757b950235e7
Create Date: 2025-11-24 01:56:13.164521

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = '021cd2fa08cc'
down_revision: Union[str, Sequence[str], None] = '757b950235e7'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Change verification_code from 6 to 4 characters.
    
    Steps:
    1. Truncate existing codes to 4 characters (take first 4 chars)
    2. Handle any duplicates by generating new unique 4-character codes
    3. Alter column type from VARCHAR(6) to VARCHAR(4)
    """
    bind = op.get_bind()
    is_sqlite = bind.dialect.name == 'sqlite'
    
    if not is_sqlite:
        # PostgreSQL: Truncate all existing codes to 4 characters
        op.execute("""
            UPDATE restaurant_reservation 
            SET verification_code = LEFT(verification_code, 4)
            WHERE LENGTH(verification_code) > 4
        """)
        
        op.execute("""
            UPDATE tour_reservation 
            SET verification_code = LEFT(verification_code, 4)
            WHERE LENGTH(verification_code) > 4
        """)
        
        # Fix duplicates by generating new codes
        # For restaurant_reservation
        op.execute("""
            DO $$
            DECLARE
                dup_code TEXT;
                new_code TEXT;
                chars TEXT := '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ';
                i INTEGER;
                found BOOLEAN;
            BEGIN
                -- Loop until no more duplicates
                LOOP
                    -- Find a duplicate
                    SELECT verification_code INTO dup_code
                    FROM restaurant_reservation
                    GROUP BY verification_code
                    HAVING COUNT(*) > 1
                    LIMIT 1;
                    
                    EXIT WHEN dup_code IS NULL;
                    
                    -- Generate a new unique code
                    LOOP
                        new_code := '';
                        FOR i IN 1..4 LOOP
                            new_code := new_code || SUBSTR(chars, FLOOR(RANDOM() * 36)::INTEGER + 1, 1);
                        END LOOP;
                        
                        -- Check if it's unique
                        SELECT NOT EXISTS(
                            SELECT 1 FROM restaurant_reservation WHERE verification_code = new_code
                        ) INTO found;
                        
                        EXIT WHEN found;
                    END LOOP;
                    
                    -- Update one duplicate with the new code
                    UPDATE restaurant_reservation
                    SET verification_code = new_code
                    WHERE id = (
                        SELECT id FROM restaurant_reservation 
                        WHERE verification_code = dup_code 
                        LIMIT 1
                    );
                END LOOP;
            END $$;
        """)
        
        # For tour_reservation
        op.execute("""
            DO $$
            DECLARE
                dup_code TEXT;
                new_code TEXT;
                chars TEXT := '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ';
                i INTEGER;
                found BOOLEAN;
            BEGIN
                LOOP
                    SELECT verification_code INTO dup_code
                    FROM tour_reservation
                    GROUP BY verification_code
                    HAVING COUNT(*) > 1
                    LIMIT 1;
                    
                    EXIT WHEN dup_code IS NULL;
                    
                    LOOP
                        new_code := '';
                        FOR i IN 1..4 LOOP
                            new_code := new_code || SUBSTR(chars, FLOOR(RANDOM() * 36)::INTEGER + 1, 1);
                        END LOOP;
                        
                        SELECT NOT EXISTS(
                            SELECT 1 FROM tour_reservation WHERE verification_code = new_code
                        ) INTO found;
                        
                        EXIT WHEN found;
                    END LOOP;
                    
                    UPDATE tour_reservation
                    SET verification_code = new_code
                    WHERE id = (
                        SELECT id FROM tour_reservation 
                        WHERE verification_code = dup_code 
                        LIMIT 1
                    );
                END LOOP;
            END $$;
        """)
        
        # Alter column type
        op.alter_column(
            'restaurant_reservation',
            'verification_code',
            existing_type=sa.String(length=6),
            type_=sa.String(length=4),
            existing_nullable=False
        )
        op.alter_column(
            'tour_reservation',
            'verification_code',
            existing_type=sa.String(length=6),
            type_=sa.String(length=4),
            existing_nullable=False
        )
    else:
        # SQLite: Just truncate (type-agnostic)
        op.execute("""
            UPDATE restaurant_reservation 
            SET verification_code = substr(verification_code, 1, 4)
            WHERE length(verification_code) > 4
        """)
        op.execute("""
            UPDATE tour_reservation 
            SET verification_code = substr(verification_code, 1, 4)
            WHERE length(verification_code) > 4
        """)


def downgrade() -> None:
    """Revert verification_code from 4 to 6 characters.
    
    Note: Original 6-character codes cannot be recovered if they were truncated.
    """
    bind = op.get_bind()
    is_sqlite = bind.dialect.name == 'sqlite'
    
    if not is_sqlite:
        # PostgreSQL: Alter column type back to 6
        op.alter_column(
            'restaurant_reservation',
            'verification_code',
            existing_type=sa.String(length=4),
            type_=sa.String(length=6),
            existing_nullable=False
        )
        op.alter_column(
            'tour_reservation',
            'verification_code',
            existing_type=sa.String(length=4),
            type_=sa.String(length=6),
            existing_nullable=False
        )
    # SQLite: No-op (type-agnostic)

