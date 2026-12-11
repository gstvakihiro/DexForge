"""cria tabela user_pokemon (favoritos e capturados)

Revision ID: a3c91d2e7b40
Revises: f7ebe46f5834
Create Date: 2026-12-11 08:00:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'a3c91d2e7b40'
down_revision: Union[str, None] = 'f7ebe46f5834'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table('user_pokemon',
    sa.Column('id', sa.UUID(), nullable=False),
    sa.Column('user_id', sa.UUID(), nullable=False),
    sa.Column('pokemon_id', sa.Integer(), nullable=False),
    sa.Column('pokemon_nome', sa.String(length=100), nullable=False),
    sa.Column('favorito', sa.Boolean(), nullable=False),
    sa.Column('capturado', sa.Boolean(), nullable=False),
    sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
    sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
    sa.ForeignKeyConstraint(['user_id'], ['users.id'], ondelete='CASCADE'),
    sa.PrimaryKeyConstraint('id'),
    sa.UniqueConstraint('user_id', 'pokemon_id', name='uq_user_pokemon')
    )
    op.create_index(op.f('ix_user_pokemon_user_id'), 'user_pokemon', ['user_id'], unique=False)


def downgrade() -> None:
    op.drop_index(op.f('ix_user_pokemon_user_id'), table_name='user_pokemon')
    op.drop_table('user_pokemon')
