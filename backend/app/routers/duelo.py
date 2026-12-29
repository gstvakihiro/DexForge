"""
Duelo de stats. Exige login.

- GET  /me/duelo             → resumo: o Duelo do Dia de hoje, vitórias e vitórias livres de hoje
- POST /me/duelo/partidas    → guarda uma partida (no Duelo do Dia, só a primeira de cada dia)

O jogo roda no navegador; aqui validamos o que dá (o dia, os limites de cartas e
rodadas, vitória coerente com as cartas) e calculamos o XP.
"""

from datetime import timedelta

from fastapi import APIRouter, Depends, HTTPException, Response, status
from sqlalchemy import func, select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.orm import Session

from app.db.database import get_db
from app.models.duelo import CARTAS_DO_DUELO, DueloResultado
from app.models.user import User
from app.routers.auth import get_current_user
from app.routers.liga import hoje_na_liga
from app.schemas.duelo import PartidaDueloIn, RegistroDueloOut, ResultadoDueloDoDia, ResumoDuelo
from app.services.duelo import XP_DUELO_DO_DIA, XP_DUELO_LIVRE, VITORIAS_LIVRES_COM_XP_POR_DIA

router = APIRouter(prefix="/me/duelo", tags=["duelo de stats"])


def resumo(db: Session, user: User) -> ResumoDuelo:
    hoje = hoje_na_liga()
    do_dia = db.scalar(
        select(DueloResultado).where(DueloResultado.user_id == user.id, DueloResultado.modo == "dia", DueloResultado.dia == hoje)
    )
    vitorias = db.scalar(select(func.count()).where(DueloResultado.user_id == user.id, DueloResultado.venceu.is_(True))) or 0
    livres_hoje = db.scalar(
        select(func.count()).where(
            DueloResultado.user_id == user.id,
            DueloResultado.modo == "livre",
            DueloResultado.dia == hoje,
            DueloResultado.venceu.is_(True),
        )
    ) or 0
    return ResumoDuelo(
        hoje=hoje,
        duelo_do_dia=ResultadoDueloDoDia(dia=do_dia.dia, venceu=do_dia.venceu, cartas=do_dia.cartas, rodadas=do_dia.rodadas)
        if do_dia
        else None,
        vitorias=vitorias,
        vitorias_livres_hoje=livres_hoje,
    )


@router.get("", response_model=ResumoDuelo)
def obter_resumo(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return resumo(db, current_user)


@router.post("/partidas", response_model=RegistroDueloOut, status_code=status.HTTP_201_CREATED)
def registrar_partida(
    dados: PartidaDueloIn,
    response: Response,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    hoje = hoje_na_liga()
    if dados.modo == "dia":
        # Aceita ontem também: quem começou antes da meia-noite termina depois
        if dados.dia not in (hoje, hoje - timedelta(days=1)):
            raise HTTPException(status.HTTP_400_BAD_REQUEST, "Esse Duelo do Dia já passou")
        dia = dados.dia
        nivel = "normal"
    else:
        dia = hoje
        nivel = dados.nivel
    # Quem venceu termina com mais da metade das cartas; quem perdeu, com menos
    if dados.venceu != (dados.cartas > CARTAS_DO_DUELO // 2):
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Resultado não bate com as cartas")

    valores = dict(
        user_id=current_user.id, modo=dados.modo, dia=dia, nivel=nivel, venceu=dados.venceu,
        cartas=dados.cartas, rodadas=dados.rodadas, usou_truques=dados.usou_truques,
    )
    if dados.modo == "dia":
        novo = db.scalar(
            insert(DueloResultado)
            .values(**valores)
            .on_conflict_do_nothing(index_elements=["user_id", "dia"], index_where=DueloResultado.modo == "dia")
            .returning(DueloResultado.id)
        )
    else:
        novo = db.scalar(insert(DueloResultado).values(**valores).returning(DueloResultado.id))
    db.commit()
    if not novo:
        response.status_code = status.HTTP_200_OK
        return RegistroDueloOut(registrado=False, xp_ganho=0, resumo=resumo(db, current_user))

    r = resumo(db, current_user)
    xp = 0
    if dados.venceu:
        if dados.modo == "dia":
            xp = XP_DUELO_DO_DIA
        elif r.vitorias_livres_hoje <= VITORIAS_LIVRES_COM_XP_POR_DIA:
            xp = XP_DUELO_LIVRE[nivel]
    return RegistroDueloOut(registrado=True, xp_ganho=xp, resumo=r)
