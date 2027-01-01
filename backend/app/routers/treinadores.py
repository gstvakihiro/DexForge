"""
Nome de treinador, perfil público, seguir e o placar do dia.

- GET  /me/treinador                    → seu nome, se o perfil é público e o time favorito
- PUT  /me/treinador                    → escolhe ou troca tudo isso
- GET  /treinadores/disponivel?nome=    → o nome está livre? (e se não, por quê)
- GET  /treinadores/{nome}              → página pública do treinador (não exige login)
- POST/DELETE /treinadores/{nome}/seguir
- GET  /placar?jogo=dex|liga&escopo=amigos|todos

Ninguém aparece pra ninguém antes de escolher um nome. Quem desliga o perfil
público some do placar e a página dele passa a responder 404.
"""

import uuid
from datetime import date, datetime

from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from sqlalchemy import func, select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.orm import Session, selectinload

from app.db.database import get_db
from app.models.conquista import UserConquista
from app.models.dex_do_dia import DexAcerto
from app.models.duelo import DueloResultado
from app.models.grade import GradeResultado
from app.models.liga import LigaResultado
from app.models.maior_menor import MaiorMenorRecorde
from app.models.masmorra import MasmorraResultado
from app.models.seguindo import Seguindo
from app.models.team import Team
from app.models.user import User
from app.models.user_pokemon import UserPokemon
from app.routers.auth import get_current_user, get_usuario_opcional
from app.routers.liga import hoje_na_liga
from app.schemas.treinador import (
    ConquistaResumo,
    DisponibilidadeOut,
    HojeDoTreinador,
    LinhaDoPlacar,
    MembroDoTime,
    PerfilOut,
    PlacarOut,
    TreinadorIn,
    TreinadorOut,
)
from app.services import nivel as svc_nivel
from app.services import treinador as regras
from app.services.conquistas import CONQUISTAS
from app.services.dex_do_dia import sequencia_atual
from app.services.estatisticas import TOTAL_POKEDEX_NACIONAL
from app.services.grade import contagem_do_dia, raridade

router = APIRouter(tags=["treinadores"])

LINHAS_NO_PLACAR_GERAL = 50
CONQUISTAS_NO_PERFIL = 4
POR_CODIGO = {c.codigo: c for c in CONQUISTAS}


def titulo_exibido(user: User) -> str:
    escolhido = user.titulo_escolhido
    if escolhido and escolhido <= max(user.nivel_maximo, user.nivel_atual):
        return svc_nivel.titulo(escolhido)
    return svc_nivel.titulo(user.nivel_atual)


def _publico(db: Session, nome: str) -> User:
    user = db.scalar(select(User).where(User.treinador == regras.normalizar(nome)))
    if user is None or not user.perfil_publico:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Treinador não encontrado")
    return user


# ---------- O seu nome ----------


def _treinador_out(user: User) -> TreinadorOut:
    return TreinadorOut(nome=user.treinador, perfil_publico=user.perfil_publico, time_favorito_id=user.time_favorito_id)


@router.get("/me/treinador", response_model=TreinadorOut)
def obter_treinador(current_user: User = Depends(get_current_user)):
    return _treinador_out(current_user)


@router.put("/me/treinador", response_model=TreinadorOut)
def salvar_treinador(
    dados: TreinadorIn, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)
):
    nome = regras.normalizar(dados.nome)
    problema = regras.problema_no_nome(nome)
    if problema:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, problema)
    dono = db.scalar(select(User.id).where(User.treinador == nome))
    if dono is not None and dono != current_user.id:
        raise HTTPException(status.HTTP_409_CONFLICT, "Esse nome já tem dono")
    if dados.time_favorito_id is not None:
        time = db.get(Team, dados.time_favorito_id)
        if time is None or time.user_id != current_user.id:
            raise HTTPException(status.HTTP_400_BAD_REQUEST, "Time não encontrado")

    current_user.treinador = nome
    current_user.perfil_publico = dados.perfil_publico
    current_user.time_favorito_id = dados.time_favorito_id
    db.commit()
    db.refresh(current_user)
    return _treinador_out(current_user)


@router.get("/treinadores/disponivel", response_model=DisponibilidadeOut)
def nome_disponivel(
    nome: str = Query(max_length=40),
    current_user: User | None = Depends(get_usuario_opcional),
    db: Session = Depends(get_db),
):
    nome = regras.normalizar(nome)
    problema = regras.problema_no_nome(nome)
    if problema:
        return DisponibilidadeOut(nome=nome, disponivel=False, motivo=problema)
    dono = db.scalar(select(User.id).where(User.treinador == nome))
    if dono is not None and (current_user is None or dono != current_user.id):
        return DisponibilidadeOut(nome=nome, disponivel=False, motivo="Esse nome já tem dono")
    return DisponibilidadeOut(nome=nome, disponivel=True)


# ---------- O dia de cada um ----------


def _dia_de(db: Session, ids: list[uuid.UUID], dia: date) -> tuple[dict[uuid.UUID, HojeDoTreinador], dict]:
    """Resultado do dia de cada pessoa e, por jogo, quando ela terminou (pra desempatar)."""
    resultado: dict[uuid.UUID, HojeDoTreinador] = {i: HojeDoTreinador() for i in ids}
    momento: dict[tuple[str, uuid.UUID], datetime] = {}
    if not ids:
        return resultado, momento
    for user_id, modo, tentativas, criado in db.execute(
        select(DexAcerto.user_id, DexAcerto.modo, DexAcerto.tentativas, DexAcerto.criado_em).where(
            DexAcerto.user_id.in_(ids), DexAcerto.dia == dia
        )
    ):
        setattr(resultado[user_id], modo, tentativas)
        momento[("dex", user_id)] = max(momento.get(("dex", user_id), criado), criado)
    for user_id, vitorias, rerolls, criado in db.execute(
        select(LigaResultado.user_id, LigaResultado.vitorias, LigaResultado.rerolls_usados, LigaResultado.criado_em).where(
            LigaResultado.user_id.in_(ids), LigaResultado.modo == "dia", LigaResultado.dia == dia
        )
    ):
        resultado[user_id].liga_vitorias = vitorias
        resultado[user_id].liga_rerolls = rerolls
        momento[("liga", user_id)] = criado
    grades = db.execute(
        select(GradeResultado.user_id, GradeResultado.respostas, GradeResultado.acertos, GradeResultado.criado_em).where(
            GradeResultado.user_id.in_(ids), GradeResultado.dia == dia
        )
    ).all()
    if grades:
        jogadores, por_casa = contagem_do_dia(
            db.scalars(select(GradeResultado.respostas).where(GradeResultado.dia == dia))
        )
        for user_id, respostas, acertos, criado in grades:
            resultado[user_id].grade_acertos = acertos
            resultado[user_id].grade_raridade = raridade(respostas, jogadores, por_casa)[1]
            momento[("grade", user_id)] = criado
    for user_id, venceu, cartas, rodadas, criado in db.execute(
        select(DueloResultado.user_id, DueloResultado.venceu, DueloResultado.cartas, DueloResultado.rodadas, DueloResultado.criado_em).where(
            DueloResultado.user_id.in_(ids), DueloResultado.modo == "dia", DueloResultado.dia == dia
        )
    ):
        resultado[user_id].duelo_venceu = venceu
        resultado[user_id].duelo_cartas = cartas
        resultado[user_id].duelo_rodadas = rodadas
        momento[("duelo", user_id)] = criado
    for user_id, andar, venceu, passos, criado in db.execute(
        select(MasmorraResultado.user_id, MasmorraResultado.andar, MasmorraResultado.venceu, MasmorraResultado.passos, MasmorraResultado.criado_em).where(
            MasmorraResultado.user_id.in_(ids), MasmorraResultado.modo == "dia", MasmorraResultado.dia == dia
        )
    ):
        resultado[user_id].masmorra_andar = andar
        resultado[user_id].masmorra_venceu = venceu
        resultado[user_id].masmorra_passos = passos
        momento[("masmorra", user_id)] = criado
    # Abismo sem fundo: o recorde de todos os tempos (e quando foi feito, pra desempatar)
    melhor = (
        select(MasmorraResultado.user_id, func.max(MasmorraResultado.andar).label("andar"))
        .where(MasmorraResultado.user_id.in_(ids), MasmorraResultado.modo == "infinito")
        .group_by(MasmorraResultado.user_id)
        .subquery()
    )
    for user_id, andar, criado in db.execute(
        select(melhor.c.user_id, melhor.c.andar, func.min(MasmorraResultado.criado_em))
        .join(MasmorraResultado, (MasmorraResultado.user_id == melhor.c.user_id) & (MasmorraResultado.andar == melhor.c.andar) & (MasmorraResultado.modo == "infinito"))
        .group_by(melhor.c.user_id, melhor.c.andar)
    ):
        resultado[user_id].abismo_recorde = andar
        momento[("abismo", user_id)] = criado
    return resultado, momento


# ---------- Perfil público ----------


@router.get("/treinadores/{nome}", response_model=PerfilOut)
def perfil(
    nome: str,
    current_user: User | None = Depends(get_usuario_opcional),
    db: Session = Depends(get_db),
):
    user = _publico(db, nome)
    hoje = hoje_na_liga()
    sou_eu = current_user is not None and current_user.id == user.id

    capturados = db.scalar(
        select(func.count()).where(
            UserPokemon.user_id == user.id,
            UserPokemon.capturado.is_(True),
            UserPokemon.pokemon_id <= TOTAL_POKEDEX_NACIONAL,
        )
    ) or 0
    conquistas = list(
        db.scalars(
            select(UserConquista)
            .where(UserConquista.user_id == user.id)
            .order_by(UserConquista.desbloqueada_em.desc(), UserConquista.codigo)
        )
    )
    conquistas = [c for c in conquistas if c.codigo in POR_CODIGO]
    dias_dex = set(db.scalars(select(DexAcerto.dia).where(DexAcerto.user_id == user.id)))
    melhor_liga = db.scalar(select(func.max(LigaResultado.vitorias)).where(LigaResultado.user_id == user.id))
    grades_completas = db.scalar(
        select(func.count()).where(GradeResultado.user_id == user.id, GradeResultado.acertos == 9)
    ) or 0
    vitorias_duelo = db.scalar(
        select(func.count()).where(DueloResultado.user_id == user.id, DueloResultado.venceu.is_(True))
    ) or 0
    recorde_maior_menor = db.scalar(
        select(func.max(MaiorMenorRecorde.recorde)).where(MaiorMenorRecorde.user_id == user.id)
    )
    recorde_masmorra = db.scalar(
        select(func.max(MasmorraResultado.andar)).where(MasmorraResultado.user_id == user.id, MasmorraResultado.modo != "infinito")
    )
    recorde_abismo = db.scalar(
        select(func.max(MasmorraResultado.andar)).where(MasmorraResultado.user_id == user.id, MasmorraResultado.modo == "infinito")
    )

    # Time favorito: o escolhido, ou o último time mexido
    consulta_time = select(Team).options(selectinload(Team.membros)).where(Team.user_id == user.id)
    if user.time_favorito_id:
        time = db.scalar(consulta_time.where(Team.id == user.time_favorito_id))
    else:
        time = db.scalar(consulta_time.order_by(Team.updated_at.desc()).limit(1))

    seguidores = db.scalar(select(func.count()).where(Seguindo.seguido_id == user.id)) or 0
    seguindo = db.scalar(select(func.count()).where(Seguindo.seguidor_id == user.id)) or 0
    eu_sigo = (
        current_user is not None
        and not sou_eu
        and db.get(Seguindo, (current_user.id, user.id)) is not None
    )

    ids = [user.id] + ([current_user.id] if current_user and not sou_eu else [])
    dia, _ = _dia_de(db, ids, hoje)

    return PerfilOut(
        nome=user.treinador,
        nivel=user.nivel_atual,
        titulo=titulo_exibido(user),
        capturados=capturados,
        total_pokemon=TOTAL_POKEDEX_NACIONAL,
        conquistas=len(conquistas),
        total_conquistas=len(CONQUISTAS),
        sequencia_dex=sequencia_atual(dias_dex, hoje),
        melhor_liga=melhor_liga,
        grades_completas=grades_completas,
        recorde_maior_menor=recorde_maior_menor,
        vitorias_duelo=vitorias_duelo,
        recorde_masmorra=recorde_masmorra,
        recorde_abismo=recorde_abismo,
        time_favorito=time.nome if time else None,
        time=[MembroDoTime(pokemon_id=m.pokemon_id, pokemon_nome=m.pokemon_nome) for m in time.membros] if time else [],
        conquistas_recentes=[
            ConquistaResumo(codigo=c.codigo, emoji=POR_CODIGO[c.codigo].emoji, titulo=POR_CODIGO[c.codigo].titulo)
            for c in conquistas[:CONQUISTAS_NO_PERFIL]
        ],
        mais_conquistas=max(0, len(conquistas) - CONQUISTAS_NO_PERFIL),
        seguidores=seguidores,
        seguindo=seguindo,
        hoje=dia[user.id],
        sou_eu=sou_eu,
        eu_sigo=eu_sigo,
        meu_hoje=dia[current_user.id] if current_user and not sou_eu else None,
    )


@router.post("/treinadores/{nome}/seguir", status_code=status.HTTP_204_NO_CONTENT)
def seguir(nome: str, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    user = _publico(db, nome)
    if user.id == current_user.id:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Não dá pra seguir você mesmo")
    db.execute(
        insert(Seguindo).values(seguidor_id=current_user.id, seguido_id=user.id).on_conflict_do_nothing()
    )
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.delete("/treinadores/{nome}/seguir", status_code=status.HTTP_204_NO_CONTENT)
def deixar_de_seguir(nome: str, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    # Deixar de seguir funciona mesmo se a pessoa ficou privada depois
    user = db.scalar(select(User).where(User.treinador == regras.normalizar(nome)))
    if user is not None:
        db.execute(
            Seguindo.__table__.delete().where(
                Seguindo.seguidor_id == current_user.id, Seguindo.seguido_id == user.id
            )
        )
        db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)


# ---------- Placar ----------


def _jogou(jogo: str, h: HojeDoTreinador) -> bool:
    if jogo == "dex":
        return h.classico is not None or h.sombra is not None
    if jogo == "grade":
        return h.grade_acertos is not None
    if jogo == "duelo":
        return h.duelo_venceu is not None
    if jogo == "masmorra":
        return h.masmorra_andar is not None
    if jogo == "abismo":
        return h.abismo_recorde is not None
    return h.liga_vitorias is not None


def _chave(jogo: str, user_id, h: HojeDoTreinador, momentos) -> tuple:
    """Dex: quem fechou mais modos, depois menos palpites. Liga: mais longe, depois menos sorteios extras.
    Grade: mais casas, depois mais original (menos pontos de raridade). Empate: quem terminou primeiro."""
    quando = momentos.get((jogo, user_id))
    if jogo == "dex":
        modos = (h.classico is not None) + (h.sombra is not None)
        return (-modos, (h.classico or 0) + (h.sombra or 0), quando)
    if jogo == "grade":
        return (-(h.grade_acertos or 0), h.grade_raridade or 0, quando)
    if jogo == "duelo":
        # Quem venceu fica na frente (menos rodadas primeiro); quem perdeu, por cartas na mão
        if h.duelo_venceu:
            return (0, h.duelo_rodadas or 0, quando)
        return (1, -(h.duelo_cartas or 0), quando)
    if jogo == "masmorra":
        # Mais fundo primeiro; quem conquistou, na frente; depois, menos passos
        return (-(h.masmorra_andar or 0), not h.masmorra_venceu, h.masmorra_passos or 0, quando)
    if jogo == "abismo":
        # Recorde de todos os tempos: mais fundo primeiro; empate, quem chegou lá antes
        return (-(h.abismo_recorde or 0), quando)
    return (-(h.liga_vitorias or 0), h.liga_rerolls or 0, quando)


@router.get("/placar", response_model=PlacarOut)
def placar(
    jogo: str = Query("dex", pattern="^(dex|liga|grade|duelo|masmorra|abismo)$"),
    escopo: str = Query("amigos", pattern="^(amigos|todos)$"),
    current_user: User | None = Depends(get_usuario_opcional),
    db: Session = Depends(get_db),
):
    hoje = hoje_na_liga()
    if escopo == "amigos" and current_user is None:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Entre pra ver o placar dos amigos")

    segue_alguem = False
    if current_user is not None:
        seguidos = select(Seguindo.seguido_id).where(Seguindo.seguidor_id == current_user.id)
        segue_alguem = db.scalar(
            select(func.count()).select_from(User).where(
                User.id.in_(seguidos), User.perfil_publico.is_(True), User.treinador.is_not(None)
            )
        ) > 0

    publicos = (User.perfil_publico.is_(True)) & (User.treinador.is_not(None))
    if escopo == "amigos":
        seguidos = select(Seguindo.seguido_id).where(Seguindo.seguidor_id == current_user.id)
        pessoas = list(db.scalars(select(User).where(User.id.in_(seguidos), publicos)))
        pessoas.append(current_user)
    else:
        # Só quem jogou hoje o jogo escolhido
        if jogo == "dex":
            jogaram = select(DexAcerto.user_id).where(DexAcerto.dia == hoje)
        elif jogo == "grade":
            jogaram = select(GradeResultado.user_id).where(GradeResultado.dia == hoje)
        elif jogo == "duelo":
            jogaram = select(DueloResultado.user_id).where(DueloResultado.modo == "dia", DueloResultado.dia == hoje)
        elif jogo == "masmorra":
            jogaram = select(MasmorraResultado.user_id).where(MasmorraResultado.modo == "dia", MasmorraResultado.dia == hoje)
        elif jogo == "abismo":
            jogaram = select(MasmorraResultado.user_id).where(MasmorraResultado.modo == "infinito")
        else:
            jogaram = select(LigaResultado.user_id).where(LigaResultado.modo == "dia", LigaResultado.dia == hoje)
        pessoas = list(db.scalars(select(User).where(User.id.in_(jogaram), publicos)))

    dia, momentos = _dia_de(db, [p.id for p in pessoas], hoje)

    def linha(p: User, posicao: int | None) -> LinhaDoPlacar:
        eu = current_user is not None and p.id == current_user.id
        return LinhaDoPlacar(
            posicao=posicao,
            nome=p.treinador,
            nivel=p.nivel_atual,
            titulo=titulo_exibido(p),
            eu=eu,
            hoje=dia[p.id],
        )

    jogaram_hoje = sorted(
        (p for p in pessoas if _jogou(jogo, dia[p.id])),
        key=lambda p: _chave(jogo, p.id, dia[p.id], momentos),
    )
    ordenadas = [linha(p, i + 1) for i, p in enumerate(jogaram_hoje)]
    minha_linha = None
    if escopo == "amigos":
        # Quem ainda não jogou fica embaixo, em ordem de nome (você primeiro)
        faltam = sorted(
            (p for p in pessoas if not _jogou(jogo, dia[p.id])),
            key=lambda p: (p.id != current_user.id, p.treinador or ""),
        )
        ordenadas += [linha(p, None) for p in faltam]
    else:
        minha = next((l for l in ordenadas if l.eu), None)
        ordenadas = ordenadas[:LINHAS_NO_PLACAR_GERAL]
        if minha is not None and not any(l.eu for l in ordenadas):
            minha_linha = minha

    return PlacarOut(
        jogo=jogo,
        escopo=escopo,
        dia=hoje,
        linhas=ordenadas,
        minha_linha=minha_linha,
        tem_nome=bool(current_user and current_user.treinador),
        perfil_publico=bool(current_user and current_user.perfil_publico),
        segue_alguem=segue_alguem,
    )
