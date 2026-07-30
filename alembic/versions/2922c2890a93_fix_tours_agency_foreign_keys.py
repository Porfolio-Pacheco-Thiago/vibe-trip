"""fix_tours_agency_foreign_keys

Revision ID: 2922c2890a93
Revises: 4025e01b70e4
Create Date: 2025-11-17 23:42:20.918179

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = '2922c2890a93'
down_revision: Union[str, Sequence[str], None] = '4025e01b70e4'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Fix foreign key references from tours_agencies to tours_agency."""
    # For SQLite, we need to recreate the tables with correct foreign keys
    # Since the broken FK prevents normal batch operations, we use raw SQL
    
    bind = op.get_bind()
    
    if bind.dialect.name == 'sqlite':
        # Disable foreign key checks
        op.execute('PRAGMA foreign_keys=OFF')
        
        # Fix tours_agency_images table
        op.execute('''
            CREATE TABLE tours_agency_images_new (
                id INTEGER NOT NULL,
                tours_agency_id INTEGER NOT NULL,
                image_url VARCHAR(500) NOT NULL,
                original_filename VARCHAR(255) NOT NULL,
                file_size INTEGER NOT NULL,
                mime_type VARCHAR(100) NOT NULL,
                created_at DATETIME DEFAULT (CURRENT_TIMESTAMP) NOT NULL,
                PRIMARY KEY (id),
                FOREIGN KEY(tours_agency_id) REFERENCES tours_agency (id) ON DELETE CASCADE
            )
        ''')
        
        op.execute('''
            INSERT INTO tours_agency_images_new 
            SELECT * FROM tours_agency_images
        ''')
        
        op.execute('DROP TABLE tours_agency_images')
        op.execute('ALTER TABLE tours_agency_images_new RENAME TO tours_agency_images')
        
        # Fix tours_agency_videos table
        op.execute('''
            CREATE TABLE tours_agency_videos_new (
                id INTEGER NOT NULL,
                tours_agency_id INTEGER NOT NULL,
                video_url VARCHAR(500) NOT NULL,
                original_filename VARCHAR(255) NOT NULL,
                file_size INTEGER NOT NULL,
                mime_type VARCHAR(100) NOT NULL,
                duration INTEGER NOT NULL,
                created_at DATETIME DEFAULT (CURRENT_TIMESTAMP) NOT NULL,
                PRIMARY KEY (id),
                FOREIGN KEY(tours_agency_id) REFERENCES tours_agency (id) ON DELETE CASCADE
            )
        ''')
        
        op.execute('''
            INSERT INTO tours_agency_videos_new 
            SELECT * FROM tours_agency_videos
        ''')
        
        op.execute('DROP TABLE tours_agency_videos')
        op.execute('ALTER TABLE tours_agency_videos_new RENAME TO tours_agency_videos')
        
        # Re-enable foreign key checks
        op.execute('PRAGMA foreign_keys=ON')


def downgrade() -> None:
    """Revert foreign key references back to tours_agencies (broken state)."""
    # This downgrade intentionally reverts to the broken state
    # It's here for completeness but should not be used in practice
    
    bind = op.get_bind()
    
    if bind.dialect.name == 'sqlite':
        op.execute('PRAGMA foreign_keys=OFF')
        
        # Revert tours_agency_images
        op.execute('''
            CREATE TABLE tours_agency_images_old (
                id INTEGER NOT NULL,
                tours_agency_id INTEGER NOT NULL,
                image_url VARCHAR(500) NOT NULL,
                original_filename VARCHAR(255) NOT NULL,
                file_size INTEGER NOT NULL,
                mime_type VARCHAR(100) NOT NULL,
                created_at DATETIME DEFAULT (CURRENT_TIMESTAMP) NOT NULL,
                PRIMARY KEY (id),
                FOREIGN KEY(tours_agency_id) REFERENCES tours_agencies (id) ON DELETE CASCADE
            )
        ''')
        
        op.execute('INSERT INTO tours_agency_images_old SELECT * FROM tours_agency_images')
        op.execute('DROP TABLE tours_agency_images')
        op.execute('ALTER TABLE tours_agency_images_old RENAME TO tours_agency_images')
        
        # Revert tours_agency_videos
        op.execute('''
            CREATE TABLE tours_agency_videos_old (
                id INTEGER NOT NULL,
                tours_agency_id INTEGER NOT NULL,
                video_url VARCHAR(500) NOT NULL,
                original_filename VARCHAR(255) NOT NULL,
                file_size INTEGER NOT NULL,
                mime_type VARCHAR(100) NOT NULL,
                duration INTEGER NOT NULL,
                created_at DATETIME DEFAULT (CURRENT_TIMESTAMP) NOT NULL,
                PRIMARY KEY (id),
                FOREIGN KEY(tours_agency_id) REFERENCES tours_agencies (id) ON DELETE CASCADE
            )
        ''')
        
        op.execute('INSERT INTO tours_agency_videos_old SELECT * FROM tours_agency_videos')
        op.execute('DROP TABLE tours_agency_videos')
        op.execute('ALTER TABLE tours_agency_videos_old RENAME TO tours_agency_videos')
        
        op.execute('PRAGMA foreign_keys=ON')
