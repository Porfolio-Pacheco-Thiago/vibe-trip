"""add_restaurant_and_tour_slot_tables

Revision ID: a9f2e14951b3
Revises: 4072421669eb
Create Date: 2025-11-08 20:51:16.401243

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'a9f2e14951b3'
down_revision: Union[str, Sequence[str], None] = '4072421669eb'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    # Create restaurant_slots table
    op.create_table(
        'restaurant_slots',
        sa.Column('id', sa.Integer(), nullable=False),
        sa.Column('restaurant_id', sa.Integer(), nullable=False),
        sa.Column('slot_date', sa.Date(), nullable=False),
        sa.Column('start_time', sa.Time(), nullable=False),
        sa.Column('current_capacity', sa.Integer(), nullable=False),
        sa.ForeignKeyConstraint(['restaurant_id'], ['restaurants.id'], ),
        sa.PrimaryKeyConstraint('id'),
        sa.UniqueConstraint('restaurant_id', 'slot_date', 'start_time', name='uq_restaurant_slot')
    )
    op.create_index(op.f('ix_restaurant_slots_restaurant_id'), 'restaurant_slots', ['restaurant_id'], unique=False)
    
    # Create tour_slots table
    op.create_table(
        'tour_slots',
        sa.Column('id', sa.Integer(), nullable=False),
        sa.Column('tour_id', sa.Integer(), nullable=False),
        sa.Column('slot_date', sa.Date(), nullable=False),
        sa.Column('start_time', sa.Time(), nullable=False),
        sa.Column('current_capacity', sa.Integer(), nullable=False),
        sa.ForeignKeyConstraint(['tour_id'], ['tours.id'], ),
        sa.PrimaryKeyConstraint('id'),
        sa.UniqueConstraint('tour_id', 'slot_date', 'start_time', name='uq_tour_slot')
    )
    op.create_index(op.f('ix_tour_slots_tour_id'), 'tour_slots', ['tour_id'], unique=False)


def downgrade() -> None:
    """Downgrade schema."""
    op.drop_index(op.f('ix_tour_slots_tour_id'), table_name='tour_slots')
    op.drop_table('tour_slots')
    op.drop_index(op.f('ix_restaurant_slots_restaurant_id'), table_name='restaurant_slots')
    op.drop_table('restaurant_slots')
