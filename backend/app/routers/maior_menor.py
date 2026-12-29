"""
Maior ou Menor. Exige login.

- GET  /me/maior-ou-menor           → seus recordes, por modo
- POST /me/maior-ou-menor/partidas  → manda a sequência de uma partida; guarda se for recorde

O jogo roda no navegador; aqui só guardamos o melhor de cada modo. O XP vem do
recorde (5 por ponto), então jogar muitas partidas iguais não rende nada a mais.
"""

from fastapi import APIRouter, Depends
from sqlalchemy import func, select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.orm import Session

from app.db.database import get_db
from app.models.maior_menor import MaiorMenorRecorde
from app.models.user import User
from app.routers.auth import get_current_user
from app.schemas.maior_menor import PartidaIn, PartidaOut, RecordesOut
from app.services.maior_menor import XP_POR_PONTO_DE_RECORDE

router = APIRouter(prefix="/me/maior-ou-menor", tags=["maior ou menor"])


def recordes_de(db: Session, user: User) -> dict[str, int]:
    return dict(
        db.execute(select(MaiorMenorRecorde.modo, MaiorMenorRecorde.recorde).where(MaiorMenorRecorde.user_id == user.id)).all()
    )


@router.get("", response_model=RecordesOut)
def obter_recordes(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return RecordesOut(recordes=recordes_de(db, current_user))


@router.post("/partidas", response_model=PartidaOut)
def registrar_partida(dados: PartidaIn, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    antes = recordes_de(db, current_user).get(dados.modo, 0)
    if dados.sequencia > antes:
        tabela = MaiorMenorRecorde.__table__
        db.execute(
            insert(MaiorMenorRecorde)
            .values(user_id=current_user.id, modo=dados.modo, recorde=dados.sequencia)
            .on_conflict_do_update(
                index_elements=["user_id", "modo"],
                set_={"recorde": dados.sequencia, "atualizado_em": func.now()},
                where=tabela.c.recorde < dados.sequencia,
            )
        )
        db.commit()
    recordes = recordes_de(db, current_user)
    recorde = recordes.get(dados.modo, 0)
    novo = recorde > antes
    return PartidaOut(
        novo_recorde=novo,
        recorde=recorde,
        xp_ganho=(recorde - antes) * XP_POR_PONTO_DE_RECORDE if novo else 0,
        recordes=recordes,
    )
