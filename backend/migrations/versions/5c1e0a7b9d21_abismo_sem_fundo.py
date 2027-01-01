"""abismo sem fundo: modo infinito na masmorra

Revision ID: 5c1e0a7b9d21
Revises: d468de3290eb
Create Date: 2026-12-31 23:50:00

"""
from typing import Sequence, Union

from alembic import op


# revision identifiers, used by Alembic.
revision: str = '5c1e0a7b9d21'
down_revision: Union[str, None] = 'd468de3290eb'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # O Abismo sem fundo ('infinito') não tem último andar nem limite de chefes
    op.drop_constraint('ck_masmorra_modo', 'masmorra_resultados', type_='check')
    op.drop_constraint('ck_masmorra_andar', 'masmorra_resultados', type_='check')
    op.drop_constraint('ck_masmorra_chefes', 'masmorra_resultados', type_='check')
    op.create_check_constraint('ck_masmorra_modo', 'masmorra_resultados', "modo IN ('dia', 'livre', 'infinito')")
    op.create_check_constraint('ck_masmorra_andar', 'masmorra_resultados', "andar >= 1 AND (modo = 'infinito' OR andar <= 10)")
    op.create_check_constraint('ck_masmorra_chefes', 'masmorra_resultados', 'chefes >= 0')


def downgrade() -> None:
    op.execute("DELETE FROM masmorra_resultados WHERE modo = 'infinito'")
    op.drop_constraint('ck_masmorra_chefes', 'masmorra_resultados', type_='check')
    op.drop_constraint('ck_masmorra_andar', 'masmorra_resultados', type_='check')
    op.drop_constraint('ck_masmorra_modo', 'masmorra_resultados', type_='check')
    op.create_check_constraint('ck_masmorra_modo', 'masmorra_resultados', "modo IN ('dia', 'livre')")
    op.create_check_constraint('ck_masmorra_andar', 'masmorra_resultados', 'andar BETWEEN 1 AND 10')
    op.create_check_constraint('ck_masmorra_chefes', 'masmorra_resultados', 'chefes BETWEEN 0 AND 2')
