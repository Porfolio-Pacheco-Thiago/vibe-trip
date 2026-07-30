"""add_establishment_id_to_activity

Revision ID: 02f0c49337c6
Revises: c8a9d8dd296f
Create Date: 2025-10-25 01:41:59.852878

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = '02f0c49337c6'
down_revision: Union[str, Sequence[str], None] = 'c8a9d8dd296f'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    # SQLite requires batch operations for adding foreign keys
    with op.batch_alter_table('activity', schema=None) as batch_op:
        batch_op.add_column(sa.Column('establishment_id', sa.Integer(), nullable=True))
        batch_op.create_foreign_key(
            'fk_activity_establishment_id',
            'establishments',
            ['establishment_id'], ['id']
        )


def downgrade() -> None:
    """Downgrade schema."""
    with op.batch_alter_table('activity', schema=None) as batch_op:
        batch_op.drop_constraint('fk_activity_establishment_id', type_='foreignkey')
        batch_op.drop_column('establishment_id')
