"""add is_verified and unique constraints to reviews

Revision ID: 20251122000000
Revises: 20251118000001
Create Date: 2025-11-22 00:00:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = '20251122000000'
down_revision: Union[str, None] = '20251118000001'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Add is_verified column and unique constraints to reviews table."""
    bind = op.get_bind()

    if bind.dialect.name == 'sqlite':
        # For SQLite, we need to recreate the table to add constraints
        op.execute('PRAGMA foreign_keys=OFF')

        # Create new reviews table with is_verified and unique constraints
        op.execute('''
            CREATE TABLE reviews_new (
                id INTEGER NOT NULL,
                title VARCHAR(200) NOT NULL,
                description TEXT NOT NULL,
                rating INTEGER NOT NULL,
                is_verified BOOLEAN NOT NULL DEFAULT 0,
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
                FOREIGN KEY(tour_reservation_id) REFERENCES tour_reservation (id) ON DELETE SET NULL,
                UNIQUE (tourist_id, restaurant_id),
                UNIQUE (tourist_id, tour_id)
            )
        ''')

        # Copy data from old table (all existing reviews will be non-verified by default)
        op.execute('''
            INSERT INTO reviews_new (
                id, title, description, rating, is_verified, tourist_id,
                restaurant_id, tour_id, restaurant_reservation_id,
                tour_reservation_id, likes, created_at, updated_at
            )
            SELECT
                id, title, description, rating, 0, tourist_id,
                restaurant_id, tour_id, restaurant_reservation_id,
                tour_reservation_id, likes, created_at, updated_at
            FROM reviews
        ''')

        # Drop old table and rename
        op.execute('DROP TABLE reviews')
        op.execute('ALTER TABLE reviews_new RENAME TO reviews')

        # Recreate indexes
        op.execute('CREATE INDEX ix_reviews_tourist_id ON reviews (tourist_id)')
        op.execute('CREATE INDEX ix_reviews_restaurant_id ON reviews (restaurant_id)')
        op.execute('CREATE INDEX ix_reviews_tour_id ON reviews (tour_id)')
        op.execute('CREATE UNIQUE INDEX ix_reviews_restaurant_reservation_id ON reviews (restaurant_reservation_id)')
        op.execute('CREATE UNIQUE INDEX ix_reviews_tour_reservation_id ON reviews (tour_reservation_id)')

        op.execute('PRAGMA foreign_keys=ON')

    else:
        # For PostgreSQL, we can use ALTER TABLE
        # Add is_verified column (default false - reviews start unverified)
        op.add_column('reviews', sa.Column('is_verified', sa.Boolean(), nullable=False, server_default='false'))

        # Add unique constraints
        op.create_unique_constraint('uq_tourist_restaurant_review', 'reviews', ['tourist_id', 'restaurant_id'])
        op.create_unique_constraint('uq_tourist_tour_review', 'reviews', ['tourist_id', 'tour_id'])


def downgrade() -> None:
    """Remove is_verified column and unique constraints from reviews table."""
    bind = op.get_bind()

    if bind.dialect.name == 'sqlite':
        op.execute('PRAGMA foreign_keys=OFF')

        # Recreate old reviews table structure without is_verified and unique constraints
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

        # Copy data (excluding is_verified column)
        op.execute('''
            INSERT INTO reviews_old (
                id, title, description, rating, tourist_id,
                restaurant_id, tour_id, restaurant_reservation_id,
                tour_reservation_id, likes, created_at, updated_at
            )
            SELECT
                id, title, description, rating, tourist_id,
                restaurant_id, tour_id, restaurant_reservation_id,
                tour_reservation_id, likes, created_at, updated_at
            FROM reviews
        ''')

        # Drop new table and rename
        op.execute('DROP TABLE reviews')
        op.execute('ALTER TABLE reviews_old RENAME TO reviews')

        # Recreate indexes (without unique constraints on tourist_id combinations)
        op.execute('CREATE INDEX ix_reviews_tourist_id ON reviews (tourist_id)')
        op.execute('CREATE INDEX ix_reviews_restaurant_id ON reviews (restaurant_id)')
        op.execute('CREATE INDEX ix_reviews_tour_id ON reviews (tour_id)')
        op.execute('CREATE UNIQUE INDEX ix_reviews_restaurant_reservation_id ON reviews (restaurant_reservation_id)')
        op.execute('CREATE UNIQUE INDEX ix_reviews_tour_reservation_id ON reviews (tour_reservation_id)')

        op.execute('PRAGMA foreign_keys=ON')

    else:
        # For PostgreSQL
        # Drop unique constraints
        op.drop_constraint('uq_tourist_restaurant_review', 'reviews', type_='unique')
        op.drop_constraint('uq_tourist_tour_review', 'reviews', type_='unique')

        # Drop is_verified column
        op.drop_column('reviews', 'is_verified')
