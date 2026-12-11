"""
Resultados da Liga. Exigem login.

- POST /me/liga/resultados → guarda o resultado de uma liga terminada
- GET  /me/liga            → recorde da pessoa e a Liga do Dia de hoje

O jogo roda no navegador, então o resultado vem do cliente. Validamos o que dá
(faixas, time de 6 sem repetidos, o dia da Liga do Dia) e, na Liga do Dia,
guardamos só a primeira tentativa.
"""

from datetime import date, datetime, timedelta
from zoneinfo import ZoneInfo

from fastapi import APIRouter, Depends, HTTPException, Response, status
from sqlalchemy import func, select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.orm import Session

from app.db.database import get_db
from app.models.liga import PARTIDAS_DA_LIGA, LigaResultado
from app.models.user import User
from app.routers.auth import get_current_user
from app.services.nivel import xp_da_liga
from app.schemas.liga import LigaResultadoIn, LigaResultadoOut, RecordeLiga, RegistroLigaOut

router = APIRouter(prefix="/me/liga", tags=["liga"])

FUSO_DA_LIGA = ZoneInfo("America/Sao_Paulo")


def hoje_na_liga(agora: datetime | None = None) -> date:
    """A Liga do Dia vira à meia-noite de Brasília, pra todo mundo."""
    return (agora or datetime.now(FUSO_DA_LIGA)).astimezone(FUSO_DA_LIGA).date()


def _recorde(db: Session, user: User) -> RecordeLiga:
    jogadas, melhor, titulos = db.execute(
        select(
            func.count(),
            func.coalesce(func.max(LigaResultado.vitorias), 0),
            func.count().filter(LigaResultado.vitorias == PARTIDAS_DA_LIGA),
        ).where(LigaResultado.user_id == user.id)
    ).one()
    hoje = hoje_na_liga()
    de_hoje = db.scalar(
        select(LigaResultado).where(
            LigaResultado.user_id == user.id, LigaResultado.modo == "dia", LigaResultado.dia == hoje
        )
    )
    return RecordeLiga(
        ligas_jogadas=jogadas,
        melhor=melhor,
        titulos=titulos,
        hoje=hoje,
        resultado_de_hoje=LigaResultadoOut.model_validate(de_hoje) if de_hoje else None,
    )


@router.get("", response_model=RecordeLiga)
def obter_recorde(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return _recorde(db, current_user)


@router.post("/resultados", response_model=RegistroLigaOut, status_code=status.HTTP_201_CREATED)
def registrar_resultado(
    dados: LigaResultadoIn,
    response: Response,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if dados.modo == "dia":
        # Aceita ontem também: quem começou antes da meia-noite termina depois
        hoje = hoje_na_liga()
        if dados.dia not in (hoje, hoje - timedelta(days=1)):
            raise HTTPException(status.HTTP_400_BAD_REQUEST, "Essa Liga do Dia já passou")

    xp_antes = xp_da_liga(db, current_user)
    novo_id = db.scalar(
        insert(LigaResultado)
        .values(user_id=current_user.id, **dados.model_dump())
        .on_conflict_do_nothing(index_elements=["user_id", "dia"], index_where=LigaResultado.modo == "dia")
        .returning(LigaResultado.id)
    )
    db.commit()

    if novo_id:
        resultado = db.get(LigaResultado, novo_id)
    else:
        # Liga do Dia já registrada: devolvemos a primeira tentativa
        response.status_code = status.HTTP_200_OK
        resultado = db.scalar(
            select(LigaResultado).where(
                LigaResultado.user_id == current_user.id,
                LigaResultado.modo == "dia",
                LigaResultado.dia == dados.dia,
            )
        )
    return RegistroLigaOut(
        registrado=novo_id is not None,
        resultado=LigaResultadoOut.model_validate(resultado),
        recorde=_recorde(db, current_user),
        xp_ganho=xp_da_liga(db, current_user) - xp_antes,
    )
