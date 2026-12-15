"""
Dex do Dia. Exige login.

- GET  /me/dex-do-dia          → sequência de dias e o que já acertou hoje
- POST /me/dex-do-dia/acertos  → guarda um acerto (um por modo por dia)

Como na Liga, o jogo roda no navegador e o acerto vem do cliente: validamos o
que dá (dia de hoje ou de ontem, faixas) e guardamos só o primeiro de cada modo.
"""

from datetime import timedelta

from fastapi import APIRouter, Depends, HTTPException, Response, status
from sqlalchemy import select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.orm import Session

from app.db.database import get_db
from app.models.dex_do_dia import DexAcerto
from app.models.user import User
from app.routers.auth import get_current_user
from app.routers.liga import hoje_na_liga
from app.schemas.dex_do_dia import AcertoIn, RegistroAcertoOut, ResumoDex
from app.services.dex_do_dia import sequencia_atual, xp_do_acerto

router = APIRouter(prefix="/me/dex-do-dia", tags=["dex do dia"])


def _resumo(db: Session, user: User) -> ResumoDex:
    hoje = hoje_na_liga()
    acertos = db.execute(
        select(DexAcerto.dia, DexAcerto.modo, DexAcerto.tentativas).where(DexAcerto.user_id == user.id)
    ).all()
    return ResumoDex(
        hoje=hoje,
        sequencia=sequencia_atual({dia for dia, _, _ in acertos}, hoje),
        acertos_de_hoje={modo: t for dia, modo, t in acertos if dia == hoje},
    )


@router.get("", response_model=ResumoDex)
def obter_resumo(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return _resumo(db, current_user)


@router.post("/acertos", response_model=RegistroAcertoOut, status_code=status.HTTP_201_CREATED)
def registrar_acerto(
    dados: AcertoIn,
    response: Response,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    hoje = hoje_na_liga()
    # Aceita ontem também: quem começou antes da meia-noite termina depois
    if dados.dia not in (hoje, hoje - timedelta(days=1)):
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Esse Dex do Dia já passou")

    novo = db.scalar(
        insert(DexAcerto)
        .values(user_id=current_user.id, **dados.model_dump())
        .on_conflict_do_nothing(constraint="uq_dex_acerto_dia_modo")
        .returning(DexAcerto.id)
    )
    db.commit()
    if not novo:
        response.status_code = status.HTTP_200_OK
    return RegistroAcertoOut(
        registrado=novo is not None,
        xp_ganho=xp_do_acerto(dados.tentativas) if novo else 0,
        resumo=_resumo(db, current_user),
    )
