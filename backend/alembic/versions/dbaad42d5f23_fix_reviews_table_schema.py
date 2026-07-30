"""fix_reviews_table_schema

Revision ID: dbaad42d5f23
Revises: 2922c2890a93
Create Date: 2025-11-17 23:43:57.124808

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'dbaad42d5f23'
down_revision: Union[str, Sequence[str], None] = '2922c2890a93'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Fix reviews table schema: add missing FKs, indexes, and defaults."""
    bind = op.get_bind()
    
    if bind.dialect.name == 'sqlite':
        op.execute('PRAGMA foreign_keys=OFF')
        
        # Recreate reviews table with all proper constraints
        op.execute('''
            CREATE TABLE reviews_new (
                id INTEGER NOT NULL,
                title VARCHAR(200) NOT NULL,
                description TEXT NOT NULL,
                rating INTEGER NOT NULL,
                tourist_id INTEGER NOT NULL,
                restaurant_id INTEGER,
                tour_id INTEGER,
                restaurant_reservation_id INTEGER,
                tour_reservation_id INTEGER,
                likes INTEGER NOT NULL DEFAULT 0,
                created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
                updated_at DATETIME,
                PRIMARY KEY (id),
                FOREIGN KEY(tourist_id) REFERENCES tourists (id) ON DELETE CASCADE,
                FOREIGN KEY(restaurant_id) REFERENCES restaurants (id) ON DELETE CASCADE,
                FOREIGN KEY(tour_id) REFERENCES tours (id) ON DELETE CASCADE,
                FOREIGN KEY(restaurant_reservation_id) REFERENCES restaurant_reservation (id) ON DELETE SET NULL,
                FOREIGN KEY(tour_reservation_id) REFERENCES tour_reservation (id) ON DELETE SET NULL
            )
        ''')
        
        # Copy data
        op.execute('''
            INSERT INTO reviews_new 
            SELECT * FROM reviews
        ''')
        
        # Drop old table and rename
        op.execute('DROP TABLE reviews')
        op.execute('ALTER TABLE reviews_new RENAME TO reviews')
        
        # Create indexes
        op.execute('CREATE INDEX ix_reviews_tourist_id ON reviews (tourist_id)')
        op.execute('CREATE INDEX ix_reviews_restaurant_id ON reviews (restaurant_id)')
        op.execute('CREATE INDEX ix_reviews_tour_id ON reviews (tour_id)')
        op.execute('CREATE UNIQUE INDEX ix_reviews_restaurant_reservation_id ON reviews (restaurant_reservation_id)')
        op.execute('CREATE UNIQUE INDEX ix_reviews_tour_reservation_id ON reviews (tour_reservation_id)')
        
        op.execute('PRAGMA foreign_keys=ON')


def downgrade() -> None:
    """Revert reviews table schema changes."""
    bind = op.get_bind()
    
    if bind.dialect.name == 'sqlite':
        op.execute('PRAGMA foreign_keys=OFF')
        
        # Recreate old reviews table structure
        op.execute('''
            CREATE TABLE reviews_old (
                id INTEGER NOT NULL,
                title VARCHAR(200) NOT NULL,
                description TEXT NOT NULL,
                rating INTEGER NOT NULL,
                tourist_id INTEGER NOT NULL,
                restaurant_id INTEGER,
                tour_id INTEGER,
                restaurant_reservation_id INTEGER,
                tour_reservation_id INTEGER,
                likes INTEGER NOT NULL,
                created_at DATETIME NOT NULL,
                updated_at DATETIME,
                PRIMARY KEY (id),
                CONSTRAINT fk_reviews_tourist_id_tourists FOREIGN KEY(tourist_id) REFERENCES tourists (id) ON DELETE CASCADE
            )
        ''')
        
        op.execute('INSERT INTO reviews_old SELECT * FROM reviews')
        op.execute('DROP TABLE reviews')
        op.execute('ALTER TABLE reviews_old RENAME TO reviews')
        
        # Recreate only the unique indexes that existed
        op.execute('CREATE UNIQUE INDEX ix_reviews_restaurant_reservation_id ON reviews (restaurant_reservation_id)')
        op.execute('CREATE UNIQUE INDEX ix_reviews_tour_reservation_id ON reviews (tour_reservation_id)')
        
        op.execute('PRAGMA foreign_keys=ON')
