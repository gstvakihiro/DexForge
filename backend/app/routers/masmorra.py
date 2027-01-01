"""
Masmorra do Dia. Exige login.

- GET  /me/masmorra            → resumo: a do dia de hoje, recordes, brasas e melhorias
- POST /me/masmorra/partidas   → guarda uma partida terminada (na do dia, só a primeira de cada dia)
- POST /me/masmorra/melhorias  → compra uma melhoria do Acampamento com brasas

O jogo roda no navegador; aqui validamos o que dá (o dia, os limites, chefes
coerentes com o andar e com a vitória) e calculamos brasas e XP.
"""

from datetime import timedelta

from fastapi import APIRouter, Depends, HTTPException, Response, status
from sqlalchemy import func, select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.orm import Session

from app.db.database import get_db
from app.models.masmorra import ANDARES, MasmorraProgresso, MasmorraResultado
from app.models.user import User
from app.routers.auth import get_current_user
from app.routers.liga import hoje_na_liga
from app.schemas.masmorra import MelhoriaIn, PartidaMasmorraIn, RegistroMasmorraOut, ResultadoMasmorraDoDia, ResumoMasmorra
from app.services.masmorra import (
    MELHORIAS,
    PARTIDAS_LIVRES_COM_XP_POR_DIA,
    brasas_da_partida,
    chefes_possiveis,
    xp_da_partida,
)
from app.services.estatisticas import TOTAL_POKEDEX_NACIONAL

router = APIRouter(prefix="/me/masmorra", tags=["masmorra"])


def _progresso(db: Session, user: User) -> MasmorraProgresso:
    prog = db.get(MasmorraProgresso, user.id)
    if prog is None:
        db.execute(insert(MasmorraProgresso).values(user_id=user.id, brasas=0, melhorias=[]).on_conflict_do_nothing())
        db.flush()
        prog = db.get(MasmorraProgresso, user.id)
    return prog


def resumo(db: Session, user: User) -> ResumoMasmorra:
    hoje = hoje_na_liga()
    do_dia = db.scalar(
        select(MasmorraResultado).where(
            MasmorraResultado.user_id == user.id, MasmorraResultado.modo == "dia", MasmorraResultado.dia == hoje
        )
    )
    recordes = dict(
        db.execute(
            select(MasmorraResultado.modo, func.max(MasmorraResultado.andar))
            .where(MasmorraResultado.user_id == user.id)
            .group_by(MasmorraResultado.modo)
        ).all()
    )
    partidas = db.scalar(select(func.count()).where(MasmorraResultado.user_id == user.id)) or 0
    livres_hoje = db.scalar(
        select(func.count()).where(
            MasmorraResultado.user_id == user.id, MasmorraResultado.modo != "dia", MasmorraResultado.dia == hoje
        )
    ) or 0
    prog = db.get(MasmorraProgresso, user.id)
    return ResumoMasmorra(
        hoje=hoje,
        masmorra_do_dia=ResultadoMasmorraDoDia(
            dia=do_dia.dia, andar=do_dia.andar, venceu=do_dia.venceu, passos=do_dia.passos, time=do_dia.time
        )
        if do_dia
        else None,
        recorde_dia=recordes.get("dia"),
        recorde_livre=recordes.get("livre"),
        recorde_infinito=recordes.get("infinito"),
        conquistou=db.scalar(
            select(func.count()).where(MasmorraResultado.user_id == user.id, MasmorraResultado.venceu.is_(True))
        ) > 0,
        partidas=partidas,
        partidas_livres_hoje=livres_hoje,
        brasas=prog.brasas if prog else 0,
        melhorias=[m for m in MELHORIAS if prog and m in prog.melhorias],
    )


# Máximos por andar alcançado (30 vencidos, 10 evoluções e 600 passos por andar é muito mais do que dá)
POR_ANDAR = {"derrotados": 30, "evolucoes": 10, "passos": 600}


@router.get("", response_model=ResumoMasmorra)
def obter_resumo(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return resumo(db, current_user)


@router.post("/partidas", response_model=RegistroMasmorraOut, status_code=status.HTTP_201_CREATED)
def registrar_partida(
    dados: PartidaMasmorraIn,
    response: Response,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    hoje = hoje_na_liga()
    if dados.modo == "dia":
        # Aceita ontem também: quem começou antes da meia-noite termina depois
        if dados.dia not in (hoje, hoje - timedelta(days=1)):
            raise HTTPException(status.HTTP_400_BAD_REQUEST, "Essa Masmorra do Dia já passou")
        dia = dados.dia
    else:
        dia = hoje
    if dados.modo == "infinito":
        if dados.venceu:
            raise HTTPException(status.HTTP_400_BAD_REQUEST, "O Abismo sem fundo não tem fim")
        conquistou = db.scalar(
            select(func.count()).where(MasmorraResultado.user_id == current_user.id, MasmorraResultado.venceu.is_(True))
        )
        if not conquistou:
            raise HTTPException(status.HTTP_403_FORBIDDEN, "Conquiste os 10 andares pra liberar o Abismo sem fundo")
    elif dados.andar > ANDARES:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "A masmorra tem 10 andares")
    if dados.venceu and dados.andar != ANDARES:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Só conquista a masmorra quem chega no andar 10")
    if dados.chefes not in chefes_possiveis(dados.andar, dados.venceu):
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Os chefes não batem com o andar")
    # Tetos por andar, com folga (grama, treinadores, ninhos e baús de um andar não passam disso)
    if (
        dados.derrotados > POR_ANDAR["derrotados"] * dados.andar
        or dados.evolucoes > POR_ANDAR["evolucoes"] * dados.andar
        or dados.passos > POR_ANDAR["passos"] * dados.andar
    ):
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Números demais pra esse andar")
    if dados.recrutados > dados.derrotados:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Só dá pra recrutar quem você venceu")
    if any(not 1 <= p <= TOTAL_POKEDEX_NACIONAL for p in dados.time):
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Pokémon desconhecido no time")

    brasas = brasas_da_partida(dados.andar, dados.derrotados, dados.chefes, dados.venceu)
    valores = dict(
        user_id=current_user.id, modo=dados.modo, dia=dia, andar=dados.andar, venceu=dados.venceu,
        chefes=dados.chefes, derrotados=dados.derrotados, recrutados=dados.recrutados,
        evolucoes=dados.evolucoes, passos=dados.passos, time=dados.time, brasas=brasas,
    )
    consulta = insert(MasmorraResultado).values(**valores)
    if dados.modo == "dia":
        consulta = consulta.on_conflict_do_nothing(
            index_elements=["user_id", "dia"], index_where=MasmorraResultado.modo == "dia"
        )
    novo = db.scalar(consulta.returning(MasmorraResultado.id))
    if not novo:
        db.commit()
        response.status_code = status.HTTP_200_OK
        return RegistroMasmorraOut(registrado=False, xp_ganho=0, brasas_ganhas=0, resumo=resumo(db, current_user))

    prog = _progresso(db, current_user)
    prog.brasas += brasas
    db.commit()

    r = resumo(db, current_user)
    xp = xp_da_partida(dados.modo, dados.andar, dados.venceu)
    if dados.modo != "dia" and r.partidas_livres_hoje > PARTIDAS_LIVRES_COM_XP_POR_DIA:
        xp = 0
    return RegistroMasmorraOut(registrado=True, xp_ganho=xp, brasas_ganhas=brasas, resumo=r)


@router.post("/melhorias", response_model=ResumoMasmorra)
def comprar_melhoria(
    dados: MelhoriaIn, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)
):
    custo = MELHORIAS.get(dados.melhoria)
    if custo is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Essa melhoria não existe")
    prog = db.scalar(
        select(MasmorraProgresso).where(MasmorraProgresso.user_id == current_user.id).with_for_update()
    ) or _progresso(db, current_user)
    if dados.melhoria in prog.melhorias:
        raise HTTPException(status.HTTP_409_CONFLICT, "Você já tem essa melhoria")
    if prog.brasas < custo:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Faltam brasas pra essa melhoria")
    prog.brasas -= custo
    prog.melhorias = [*prog.melhorias, dados.melhoria]
    db.commit()
    return resumo(db, current_user)
