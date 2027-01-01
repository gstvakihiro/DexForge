"""
Números do usuário usados pelo dashboard e pelas conquistas.

Tudo é calculado a partir das tabelas user_pokemon e teams, então nunca
fica "fora de sincronia" com o que o usuário realmente marcou.
"""

from collections import Counter
from dataclasses import dataclass, field

import httpx
from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from app.models.dex_do_dia import DexAcerto
from app.models.grade import GradeResultado
from app.models.maior_menor import MaiorMenorRecorde
from app.models.duelo import CARTAS_DO_DUELO, DueloResultado
from app.models.liga import PARTIDAS_DA_LIGA, LigaResultado
from app.models.masmorra import MasmorraProgresso, MasmorraResultado
from app.services.dex_do_dia import maior_sequencia, xp_do_acerto
from app.services.grade import CASAS, xp_da_grade
from app.services.maior_menor import xp_dos_recordes
from app.services.duelo import xp_dos_duelos
from app.services.masmorra import xp_das_masmorras
from app.models.team import Team
from app.models.user import User
from app.models.user_pokemon import UserPokemon
from app.services import pokeapi

# Faixas de número da Pokédex Nacional por geração (são fixas)
GERACOES = [
    ("generation-i", "Geração I", "Kanto", 1, 151),
    ("generation-ii", "Geração II", "Johto", 152, 251),
    ("generation-iii", "Geração III", "Hoenn", 252, 386),
    ("generation-iv", "Geração IV", "Sinnoh", 387, 493),
    ("generation-v", "Geração V", "Unova", 494, 649),
    ("generation-vi", "Geração VI", "Kalos", 650, 721),
    ("generation-vii", "Geração VII", "Alola", 722, 809),
    ("generation-viii", "Geração VIII", "Galar", 810, 905),
    ("generation-ix", "Geração IX", "Paldea", 906, 1025),
]
TOTAL_POKEDEX_NACIONAL = 1025


@dataclass
class Estatisticas:
    favoritos: int = 0
    capturados_ids: set[int] = field(default_factory=set)
    tipos_capturados: Counter = field(default_factory=Counter)
    times: int = 0
    maior_time: int = 0
    marcacoes: list[UserPokemon] = field(default_factory=list)
    # Liga
    ligas_jogadas: int = 0
    melhor_liga: int = 0
    titulos_sem_reroll: int = 0
    titulos_do_dia: int = 0
    # Dex do Dia
    dex_xp: int = 0
    dex_de_primeira: int = 0
    dex_sombra_rapida: int = 0
    dex_maior_sequencia: int = 0
    grade_xp: int = 0
    grade_completas: int = 0
    grade_perfeitas: int = 0
    """Grades completas sem nenhum erro (9 palpites, 9 acertos)"""
    maior_menor_xp: int = 0
    maior_menor_recorde: int = 0
    """O maior recorde entre os modos do Maior ou Menor"""
    duelo_xp: int = 0
    duelo_vitorias: int = 0
    duelo_baralho_inteiro: int = 0
    """Vitórias ficando com as 20 cartas"""
    duelo_sem_truques: int = 0
    """Vitórias sem usar Espiar, Trocar nem Turbo"""
    masmorra_xp: int = 0
    masmorra_partidas: int = 0
    masmorra_recorde: int = 0
    """O andar mais fundo na masmorra de 10 andares"""
    masmorra_abismo: int = 0
    """O andar mais fundo no Abismo sem fundo"""
    masmorra_vitorias: int = 0
    """Vezes que conquistou os 10 andares"""
    masmorra_melhorias: int = 0

    @property
    def capturados(self) -> int:
        return len(self.capturados_ids)

    def capturados_na_faixa(self, inicio: int, fim: int) -> int:
        return sum(1 for i in self.capturados_ids if inicio <= i <= fim)


def _preencher_tipos_faltando(db: Session, marcacoes: list[UserPokemon]) -> None:
    """
    Registros criados antes da coluna `tipos` existir vêm com tipos nulos.
    Preenchemos uma única vez, consultando a PokéAPI (que tem cache no Redis).
    Se a PokéAPI estiver fora, seguimos sem esses tipos por enquanto.
    """
    alterou = False
    for m in marcacoes:
        if m.tipos is None:
            try:
                detalhe = pokeapi.get_pokemon_detail(str(m.pokemon_id))
            except httpx.HTTPError:
                continue
            if detalhe:
                m.tipos = detalhe["tipos"]
                alterou = True
    if alterou:
        db.commit()


def calcular(db: Session, user: User) -> Estatisticas:
    marcacoes = list(
        db.scalars(select(UserPokemon).where(UserPokemon.user_id == user.id)).all()
    )
    _preencher_tipos_faltando(db, [m for m in marcacoes if m.capturado])

    times = db.scalars(
        select(Team).options(selectinload(Team.membros)).where(Team.user_id == user.id)
    ).all()

    est = Estatisticas(marcacoes=marcacoes)
    for m in marcacoes:
        if m.favorito:
            est.favoritos += 1
        # Formas alternativas (IDs 10001+) não contam pro progresso da Pokédex
        if m.capturado and m.pokemon_id <= TOTAL_POKEDEX_NACIONAL:
            est.capturados_ids.add(m.pokemon_id)
            for t in m.tipos or []:
                est.tipos_capturados[t] += 1
    ligas = db.execute(
        select(LigaResultado.modo, LigaResultado.vitorias, LigaResultado.rerolls_usados).where(
            LigaResultado.user_id == user.id
        )
    ).all()
    est.ligas_jogadas = len(ligas)
    est.melhor_liga = max((v for _, v, _ in ligas), default=0)
    est.titulos_sem_reroll = sum(1 for _, v, r in ligas if v == PARTIDAS_DA_LIGA and r == 0)
    est.titulos_do_dia = sum(1 for m, v, _ in ligas if m == "dia" and v == PARTIDAS_DA_LIGA)

    acertos = db.execute(
        select(DexAcerto.dia, DexAcerto.modo, DexAcerto.tentativas).where(DexAcerto.user_id == user.id)
    ).all()
    est.dex_xp = sum(xp_do_acerto(t) for _, _, t in acertos)
    est.dex_de_primeira = sum(1 for _, _, t in acertos if t == 1)
    est.dex_sombra_rapida = sum(1 for _, m, t in acertos if m == "sombra" and t <= 2)
    est.dex_maior_sequencia = maior_sequencia({d for d, _, _ in acertos})

    grades = db.execute(
        select(GradeResultado.acertos, GradeResultado.palpites).where(GradeResultado.user_id == user.id)
    ).all()
    est.grade_xp = sum(xp_da_grade(a) for a, _ in grades)
    est.grade_completas = sum(1 for a, _ in grades if a == CASAS)
    est.grade_perfeitas = sum(1 for a, p in grades if a == CASAS and p == CASAS)

    recordes = dict(
        db.execute(select(MaiorMenorRecorde.modo, MaiorMenorRecorde.recorde).where(MaiorMenorRecorde.user_id == user.id)).all()
    )
    est.maior_menor_xp = xp_dos_recordes(recordes)
    est.maior_menor_recorde = max(recordes.values(), default=0)

    duelos = db.execute(
        select(
            DueloResultado.modo, DueloResultado.dia, DueloResultado.nivel, DueloResultado.venceu,
            DueloResultado.criado_em, DueloResultado.cartas, DueloResultado.usou_truques,
        ).where(DueloResultado.user_id == user.id)
    ).all()
    est.duelo_xp = xp_dos_duelos((m, d, n, v, c) for m, d, n, v, c, _, _ in duelos)
    est.duelo_vitorias = sum(1 for d in duelos if d.venceu)
    est.duelo_baralho_inteiro = sum(1 for d in duelos if d.venceu and d.cartas == CARTAS_DO_DUELO)
    est.duelo_sem_truques = sum(1 for d in duelos if d.venceu and not d.usou_truques)

    masmorras = db.execute(
        select(
            MasmorraResultado.modo, MasmorraResultado.dia, MasmorraResultado.andar,
            MasmorraResultado.venceu, MasmorraResultado.criado_em,
        ).where(MasmorraResultado.user_id == user.id)
    ).all()
    est.masmorra_xp = xp_das_masmorras(masmorras)
    est.masmorra_partidas = len(masmorras)
    est.masmorra_recorde = max((m.andar for m in masmorras if m.modo != "infinito"), default=0)
    est.masmorra_abismo = max((m.andar for m in masmorras if m.modo == "infinito"), default=0)
    est.masmorra_vitorias = sum(1 for m in masmorras if m.venceu)
    prog = db.get(MasmorraProgresso, user.id)
    est.masmorra_melhorias = len(prog.melhorias) if prog else 0

    est.times = len(times)
    est.maior_time = max((len(t.membros) for t in times), default=0)
    return est
