"""add reservation tables

Revision ID: 20251110040500
Revises: d952365a60db
Create Date: 2025-11-10 04:05:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = '20251110040500'
down_revision: Union[str, Sequence[str], None] = 'd952365a60db'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    # Create tour_reservation table
    op.create_table(
        'tour_reservation',
        sa.Column('id', sa.Integer(), autoincrement=True, nullable=False),
        sa.Column('tourist_id', sa.Integer(), nullable=False),
        sa.Column('tour_id', sa.Integer(), nullable=False),
        sa.Column('reservation_date', sa.Date(), nullable=False),
        sa.Column('reservation_time', sa.Time(), nullable=False),
        sa.Column('attendees', sa.Integer(), nullable=False),
        sa.ForeignKeyConstraint(['tourist_id'], ['tourists.id'], ),
        sa.ForeignKeyConstraint(['tour_id'], ['tours.id'], ),
        sa.PrimaryKeyConstraint('id')
    )
    op.create_index(op.f('ix_tour_reservation_tourist_id'), 'tour_reservation', ['tourist_id'], unique=False)
    op.create_index(op.f('ix_tour_reservation_tour_id'), 'tour_reservation', ['tour_id'], unique=False)
    
    # Create restaurant_reservation table
    op.create_table(
        'restaurant_reservation',
        sa.Column('id', sa.Integer(), autoincrement=True, nullable=False),
        sa.Column('user_id', sa.Integer(), nullable=False),
        sa.Column('restaurant_id', sa.Integer(), nullable=False),
        sa.Column('reservation_date', sa.Date(), nullable=False),
        sa.Column('reservation_time', sa.Time(), nullable=False),
        sa.Column('attendees', sa.Integer(), nullable=False),
        sa.ForeignKeyConstraint(['user_id'], ['tourists.id'], ),
        sa.ForeignKeyConstraint(['restaurant_id'], ['restaurants.id'], ),
        sa.PrimaryKeyConstraint('id')
    )
    op.create_index(op.f('ix_restaurant_reservation_user_id'), 'restaurant_reservation', ['user_id'], unique=False)
    op.create_index(op.f('ix_restaurant_reservation_restaurant_id'), 'restaurant_reservation', ['restaurant_id'], unique=False)


def downgrade() -> None:
    """Downgrade schema."""
    op.drop_index(op.f('ix_restaurant_reservation_restaurant_id'), table_name='restaurant_reservation')
    op.drop_index(op.f('ix_restaurant_reservation_user_id'), table_name='restaurant_reservation')
    op.drop_table('restaurant_reservation')
    op.drop_index(op.f('ix_tour_reservation_tour_id'), table_name='tour_reservation')
    op.drop_index(op.f('ix_tour_reservation_tourist_id'), table_name='tour_reservation')
    op.drop_table('tour_reservation')
