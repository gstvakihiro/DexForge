"""
Regras das conquistas.

Cada conquista tem uma meta numérica e uma função que mede o progresso do
usuário a partir das Estatisticas. Quando o progresso alcança a meta, ela é
desbloqueada e gravamos a data em user_conquistas (uma vez só).

Pra criar uma conquista nova, basta adicionar um item na lista CONQUISTAS.
"""

from dataclasses import dataclass
from datetime import datetime
from typing import Callable

from sqlalchemy import select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.orm import Session

from app.models.conquista import UserConquista
from app.models.user import User
from app.services.estatisticas import TOTAL_POKEDEX_NACIONAL, Estatisticas, calcular
from app.services.masmorra import MELHORIAS

TOTAL_TIPOS = 18
INICIAIS_KANTO = {1, 4, 7}  # Bulbasaur, Charmander, Squirtle


@dataclass(frozen=True)
class Conquista:
    codigo: str
    emoji: str
    titulo: str
    descricao: str
    meta: int
    progresso: Callable[[Estatisticas], int]


CONQUISTAS: list[Conquista] = [
    Conquista("primeiro_favorito", "❤️", "Amor à primeira vista", "Favorite seu primeiro Pokémon", 1,
              lambda e: e.favoritos),
    Conquista("coracao_grande", "💖", "Coração grande", "Tenha 10 Pokémon favoritos", 10,
              lambda e: e.favoritos),
    Conquista("primeira_captura", "⚪", "Primeira captura", "Marque seu primeiro Pokémon como capturado", 1,
              lambda e: e.capturados),
    Conquista("iniciais_kanto", "🌱", "Escolha difícil", "Capture Bulbasaur, Charmander e Squirtle", 3,
              lambda e: len(INICIAIS_KANTO & e.capturados_ids)),
    Conquista("treinador_iniciante", "🎒", "Treinador iniciante", "Capture 10 Pokémon", 10,
              lambda e: e.capturados),
    Conquista("treinador_dedicado", "🏅", "Treinador dedicado", "Capture 50 Pokémon", 50,
              lambda e: e.capturados),
    Conquista("centenario", "💯", "Centenário", "Capture 100 Pokémon", 100,
              lambda e: e.capturados),
    Conquista("colecionador_de_tipos", "🌈", "Colecionador de tipos", "Capture ao menos um Pokémon de cada tipo",
              TOTAL_TIPOS, lambda e: len(e.tipos_capturados)),
    Conquista("kanto_completo", "🗺️", "Kanto completo", "Capture todos os 151 Pokémon da Geração I", 151,
              lambda e: e.capturados_na_faixa(1, 151)),
    Conquista("primeiro_time", "🧩", "Montando a equipe", "Crie seu primeiro time", 1,
              lambda e: e.times),
    Conquista("time_completo", "🛡️", "Equipe completa", "Monte um time com 6 Pokémon", 6,
              lambda e: e.maior_time),
    Conquista("estrategista", "♟️", "Estrategista", "Crie 5 times diferentes", 5,
              lambda e: e.times),
    Conquista("estreia_liga", "🎮", "Estreia na Liga", "Jogue sua primeira Liga", 1,
              lambda e: e.ligas_jogadas),
    Conquista("rumo_a_elite", "🏟️", "Rumo à Elite", "Vença o Líder de Ginásio na Liga", 2,
              lambda e: e.melhor_liga),
    Conquista("campeao_liga", "🏆", "Campeão da Liga", "Vença as 5 partidas da Liga", 5,
              lambda e: e.melhor_liga),
    Conquista("sem_segunda_chance", "🎯", "Sem segunda chance", "Seja campeão da Liga sem sortear de novo", 1,
              lambda e: e.titulos_sem_reroll),
    Conquista("campeao_do_dia", "📅", "Campeão do Dia", "Seja campeão na Liga do Dia", 1,
              lambda e: e.titulos_do_dia),
    Conquista("de_primeira", "⚡", "De primeira", "Acerte o Dex do Dia no 1º palpite", 1,
              lambda e: e.dex_de_primeira),
    Conquista("olho_afiado", "👁️", "Olho afiado", "Acerte a Sombra do Dex do Dia em até 2 palpites", 1,
              lambda e: e.dex_sombra_rapida),
    Conquista("semana_seguida", "📆", "Uma semana seguida", "Acerte o Dex do Dia 7 dias seguidos", 7,
              lambda e: e.dex_maior_sequencia),
    Conquista("grade_completa", "🧩", "Grade completa", "Preencha as 9 casas da Grade do Dia", 1,
              lambda e: e.grade_completas),
    Conquista("sem_errar", "💎", "Sem errar nenhuma", "Complete a Grade do Dia sem gastar palpite à toa", 1,
              lambda e: e.grade_perfeitas),
    Conquista("em_chamas", "🔥", "Em chamas", "Faça uma sequência de 10 no Maior ou Menor", 10,
              lambda e: e.maior_menor_recorde),
    Conquista("enciclopedia", "🧠", "Enciclopédia ambulante", "Faça uma sequência de 25 no Maior ou Menor", 25,
              lambda e: e.maior_menor_recorde),
    Conquista("primeiro_duelo", "⚔️", "Primeiro duelo", "Vença uma partida do Duelo de stats", 1,
              lambda e: e.duelo_vitorias),
    Conquista("baralho_inteiro", "🃏", "Baralho inteiro", "Vença um duelo ficando com as 20 cartas", 1,
              lambda e: e.duelo_baralho_inteiro),
    Conquista("sem_truques", "🎩", "Sem truques", "Vença um duelo sem usar Espiar, Trocar nem Turbo", 1,
              lambda e: e.duelo_sem_truques),
    Conquista("primeira_descida", "🔦", "Primeira descida", "Termine uma partida da Masmorra", 1,
              lambda e: e.masmorra_partidas),
    Conquista("fundo_da_masmorra", "🕯️", "Fundo da masmorra", "Conquiste os 10 andares da Masmorra", 1,
              lambda e: e.masmorra_vitorias),
    Conquista("sem_fundo", "🌌", "Sem fundo", "Chegue ao andar 20 no Abismo sem fundo", 20,
              lambda e: e.masmorra_abismo),
    Conquista("acampamento_completo", "🏕️", "Acampamento completo", "Compre todas as melhorias do Acampamento", len(MELHORIAS),
              lambda e: e.masmorra_melhorias),
    Conquista("mestre_pokemon", "👑", "Mestre Pokémon", "Complete a Pokédex Nacional", TOTAL_POKEDEX_NACIONAL,
              lambda e: e.capturados),
]


@dataclass
class ConquistaStatus:
    conquista: Conquista
    progresso: int
    desbloqueada_em: datetime | None


def avaliar(db: Session, user: User, est: Estatisticas | None = None) -> tuple[list[ConquistaStatus], list[str]]:
    """
    Calcula o progresso de todas as conquistas, grava as que acabaram de ser
    desbloqueadas e devolve (status de todas, códigos das recém-desbloqueadas).

    Conquista desbloqueada é pra sempre: se a pessoa desmarcar Pokémon depois,
    ela continua com a conquista.
    """
    est = est or calcular(db, user)

    def desbloqueadas() -> dict[str, UserConquista]:
        return {
            c.codigo: c
            for c in db.scalars(select(UserConquista).where(UserConquista.user_id == user.id))
        }

    ja_tem = desbloqueadas()
    alcancadas = [
        c.codigo for c in CONQUISTAS if c.codigo not in ja_tem and c.progresso(est) >= c.meta
    ]

    novas: list[str] = []
    if alcancadas:
        # ON CONFLICT DO NOTHING: se duas requisições avaliarem ao mesmo tempo,
        # só uma grava (e só ela "anuncia" a conquista como nova)
        novas = list(
            db.scalars(
                insert(UserConquista)
                .values([{"user_id": user.id, "codigo": c} for c in alcancadas])
                .on_conflict_do_nothing(constraint="uq_user_conquista")
                .returning(UserConquista.codigo)
            )
        )
        db.commit()
        ja_tem = desbloqueadas()

    status = [
        ConquistaStatus(
            conquista=c,
            progresso=min(c.progresso(est), c.meta),
            desbloqueada_em=ja_tem[c.codigo].desbloqueada_em if c.codigo in ja_tem else None,
        )
        for c in CONQUISTAS
    ]
    return status, novas
