"""
Nível e XP do treinador.

O XP é calculado a partir do que já está no banco (capturas, conquistas e
resultados da Liga), então acompanha a Pokédex de verdade: desmarcar uma
captura tira o XP dela. Já os títulos, uma vez ganhos, ficam: guardamos o
maior nível que a pessoa já alcançou (users.nivel_maximo).
"""

from collections import defaultdict
from dataclasses import dataclass
from datetime import date
from zoneinfo import ZoneInfo

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.models.conquista import UserConquista
from app.models.liga import PARTIDAS_DA_LIGA, LigaResultado
from app.models.user import User
from app.services.estatisticas import GERACOES, Estatisticas

XP_POR_CAPTURA = 10
XP_POR_GERACAO = 500
XP_POR_CONQUISTA = 100
XP_POR_VITORIA_NA_LIGA = 15
XP_BONUS_CAMPEAO = 50
MULTIPLICADOR_LIGA_DO_DIA = 2
LIGAS_LIVRES_POR_DIA = 5  # só as primeiras do dia rendem XP (evita "farmar")

FUSO = ZoneInfo("America/Sao_Paulo")

TITULOS = [
    "Novato", "Aprendiz de Treinador", "Explorador de Rotas", "Observador de Campo", "Treinador Iniciante",
    "Caçador de Insígnias", "Pesquisador Júnior", "Rastreador", "Treinador de Ginásio", "Treinador Experiente",
    "Estrategista", "Domador de Tipos", "Pesquisador de Campo", "Desafiante", "Treinador Veterano",
    "Guardião da Pokédex", "Especialista em Batalha", "Líder em Treinamento", "Líder de Ginásio", "Ás da Liga",
    "Professor Assistente", "Desafiante da Elite", "Membro da Elite", "Mestre Estrategista", "Campeão Regional",
    "Lenda Viva", "Mestre das Regiões", "Grande Campeão", "Mestre Lendário", "Mestre Pokémon",
]
NIVEL_MAXIMO = len(TITULOS)


def xp_para_nivel(nivel: int) -> int:
    """XP total pra chegar a um nível (o 1 é de graça). Cresce a cada nível."""
    n = nivel - 1
    return 20 * n * n + 80 * n


def nivel_do_xp(xp: int) -> int:
    nivel = 1
    while nivel < NIVEL_MAXIMO and xp >= xp_para_nivel(nivel + 1):
        nivel += 1
    return nivel


def titulo(nivel: int) -> str:
    return TITULOS[max(1, min(nivel, NIVEL_MAXIMO)) - 1]


def xp_de_uma_liga(modo: str, vitorias: int) -> int:
    xp = vitorias * XP_POR_VITORIA_NA_LIGA + (XP_BONUS_CAMPEAO if vitorias == PARTIDAS_DA_LIGA else 0)
    return xp * (MULTIPLICADOR_LIGA_DO_DIA if modo == "dia" else 1)


def xp_da_liga(db: Session, user: User) -> int:
    """Soma o XP de todas as ligas, contando só as primeiras ligas livres de cada dia."""
    resultados = db.execute(
        select(LigaResultado.modo, LigaResultado.vitorias, LigaResultado.criado_em)
        .where(LigaResultado.user_id == user.id)
        .order_by(LigaResultado.criado_em, LigaResultado.id)
    ).all()
    livres_no_dia: dict[date, int] = defaultdict(int)
    total = 0
    for modo, vitorias, criado_em in resultados:
        if modo == "livre":
            dia = criado_em.astimezone(FUSO).date()
            livres_no_dia[dia] += 1
            if livres_no_dia[dia] > LIGAS_LIVRES_POR_DIA:
                continue
        total += xp_de_uma_liga(modo, vitorias)
    return total


@dataclass
class Nivel:
    xp: int
    nivel: int
    xp_do_nivel: int
    xp_do_proximo: int | None
    fontes: dict[str, int]
    nivel_maximo: int
    titulo_escolhido: int | None

    @property
    def titulo(self) -> str:
        return titulo(self.titulo_escolhido or self.nivel)


def calcular(db: Session, user: User, est: Estatisticas) -> Nivel:
    geracoes_completas = sum(
        1 for _, _, _, inicio, fim in GERACOES if est.capturados_na_faixa(inicio, fim) == fim - inicio + 1
    )
    conquistas = db.scalar(select(func.count()).where(UserConquista.user_id == user.id)) or 0
    fontes = {
        "pokedex": est.capturados * XP_POR_CAPTURA,
        "geracoes": geracoes_completas * XP_POR_GERACAO,
        "conquistas": conquistas * XP_POR_CONQUISTA,
        "liga": xp_da_liga(db, user),
        "dex": est.dex_xp,
        "grade": est.grade_xp,
        "maior_menor": est.maior_menor_xp,
        "duelo": est.duelo_xp,
        "masmorra": est.masmorra_xp,
    }
    xp = sum(fontes.values())
    nivel = nivel_do_xp(xp)
    return Nivel(
        xp=xp,
        nivel=nivel,
        xp_do_nivel=xp_para_nivel(nivel),
        xp_do_proximo=xp_para_nivel(nivel + 1) if nivel < NIVEL_MAXIMO else None,
        fontes=fontes,
        nivel_maximo=max(user.nivel_maximo, nivel),
        titulo_escolhido=user.titulo_escolhido if user.titulo_escolhido and user.titulo_escolhido <= max(user.nivel_maximo, nivel) else None,
    )


def guardar_nivel_atual(db: Session, user: User, n: Nivel) -> None:
    """Guarda o nível de agora em users.nivel_atual (o placar lê de lá)."""
    if user.nivel_atual != n.nivel:
        user.nivel_atual = n.nivel
        db.commit()
        db.refresh(user)


def registrar_subida(db: Session, user: User, n: Nivel) -> list[int]:
    """
    Se o nível atual passou do maior já alcançado, guarda o novo máximo e devolve
    os níveis recém-alcançados (pra anunciar uma vez só). O UPDATE condicional evita
    anunciar duas vezes quando duas requisições chegam juntas.
    """
    anterior = user.nivel_maximo
    if n.nivel <= anterior:
        return []
    atualizado = db.execute(
        User.__table__.update()
        .where(User.id == user.id, User.nivel_maximo == anterior)
        .values(nivel_maximo=n.nivel)
    ).rowcount
    db.commit()
    db.refresh(user)
    return list(range(anterior + 1, n.nivel + 1)) if atualizado else []
