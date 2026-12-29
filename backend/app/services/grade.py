"""Pontuação e raridade da Grade do Dia."""

from collections import Counter
from collections.abc import Iterable

XP_POR_ACERTO = 10
XP_GRADE_COMPLETA = 20
CASAS = 9


def xp_da_grade(acertos: int) -> int:
    """10 XP por casa preenchida, mais 20 se completar as 9."""
    return acertos * XP_POR_ACERTO + (XP_GRADE_COMPLETA if acertos == CASAS else 0)


def contagem_do_dia(todas: Iterable[list[int]]) -> tuple[int, list[Counter]]:
    """Quantas pessoas jogaram e, casa a casa, quantas escolheram cada Pokémon."""
    por_casa = [Counter() for _ in range(CASAS)]
    jogadores = 0
    for respostas in todas:
        jogadores += 1
        for k, pokemon in enumerate(respostas):
            if pokemon:
                por_casa[k][pokemon] += 1
    return jogadores, por_casa


def raridade(respostas: list[int], jogadores: int, por_casa: list[Counter]) -> tuple[list[int | None], int]:
    """% dos jogadores do dia que escolheram o mesmo Pokémon em cada casa, e a soma.

    A soma é a pontuação de raridade: quanto menor, mais original. Casa vazia vale 100.
    """
    porcentos: list[int | None] = []
    for k, pokemon in enumerate(respostas):
        if not pokemon or not jogadores:
            porcentos.append(None)
        else:
            porcentos.append(max(1, round(100 * por_casa[k][pokemon] / jogadores)))
    return porcentos, sum(100 if p is None else p for p in porcentos)
