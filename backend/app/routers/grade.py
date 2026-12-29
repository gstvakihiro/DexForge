"""
Grade do Dia. Exige login.

- GET  /me/grade?dia=AAAA-MM-DD  → seu resultado do dia, com a raridade de cada escolha (404 se não jogou)
- POST /me/grade                 → guarda o resultado (um por dia)

Como nos outros jogos diários, a grade é sorteada e conferida no navegador: aqui
validamos o que dá (dia de hoje ou de ontem, Pokémon sem repetir, palpites) e
guardamos só o primeiro resultado do dia. A raridade é recalculada a cada
consulta, então muda conforme mais gente joga.
"""

from datetime import date, timedelta

from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from sqlalchemy import select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.orm import Session

from app.db.database import get_db
from app.models.grade import GradeResultado
from app.models.user import User
from app.routers.auth import get_current_user
from app.routers.liga import hoje_na_liga
from app.schemas.grade import RegistroGradeOut, ResultadoGradeIn, ResultadoGradeOut
from app.services.grade import contagem_do_dia, raridade, xp_da_grade

router = APIRouter(prefix="/me/grade", tags=["grade do dia"])


def contagem(db: Session, dia: date):
    return contagem_do_dia(db.scalars(select(GradeResultado.respostas).where(GradeResultado.dia == dia)))


def _out(db: Session, r: GradeResultado) -> ResultadoGradeOut:
    jogadores, por_casa = contagem(db, r.dia)
    porcentos, pontos = raridade(r.respostas, jogadores, por_casa)
    return ResultadoGradeOut(
        dia=r.dia,
        respostas=r.respostas,
        acertos=r.acertos,
        palpites=r.palpites,
        raridade=porcentos,
        pontos_raridade=pontos,
        jogadores=jogadores,
    )


@router.get("", response_model=ResultadoGradeOut)
def obter_resultado(
    dia: date | None = Query(None),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    r = db.scalar(
        select(GradeResultado).where(GradeResultado.user_id == current_user.id, GradeResultado.dia == (dia or hoje_na_liga()))
    )
    if r is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Você ainda não jogou essa grade")
    return _out(db, r)


@router.post("", response_model=RegistroGradeOut, status_code=status.HTTP_201_CREATED)
def registrar_resultado(
    dados: ResultadoGradeIn,
    response: Response,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    hoje = hoje_na_liga()
    # Aceita ontem também: quem começou antes da meia-noite termina depois
    if dados.dia not in (hoje, hoje - timedelta(days=1)):
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Essa grade já passou")
    acertos = sum(1 for r in dados.respostas if r)
    if dados.palpites < acertos:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Mais acertos do que palpites")

    novo = db.scalar(
        insert(GradeResultado)
        .values(user_id=current_user.id, dia=dados.dia, respostas=dados.respostas, acertos=acertos, palpites=dados.palpites)
        .on_conflict_do_nothing(constraint="uq_grade_um_por_dia")
        .returning(GradeResultado.id)
    )
    db.commit()
    if not novo:
        response.status_code = status.HTTP_200_OK
    r = db.scalar(select(GradeResultado).where(GradeResultado.user_id == current_user.id, GradeResultado.dia == dados.dia))
    return RegistroGradeOut(registrado=novo is not None, xp_ganho=xp_da_grade(r.acertos) if novo else 0, resultado=_out(db, r))
