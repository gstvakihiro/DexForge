"""
Regras da Masmorra que o servidor precisa saber: as melhorias do Acampamento,
quantas brasas uma partida rende e quanto XP ela vale.

- Brasas: 2 por andar, 1 por Pokémon vencido (até 60), 8 por chefe e 20 se
  conquistar os 10 andares. Valem nos dois modos.
- XP: na Masmorra do Dia, 8 por andar e mais 40 se conquistar. Na Partida
  livre e no Abismo sem fundo, 3 por andar, contando só as 5 primeiras
  partidas de cada dia (os dois modos somados).
"""

from collections import defaultdict
from collections.abc import Iterable
from datetime import date, datetime

from app.models.masmorra import CHEFES

MELHORIAS: dict[str, int] = {
    "mochila": 25,
    "parceiros": 40,
    "tocha": 60,
    "treino": 80,
    "lanterna": 100,
    "quarto": 150,
}
"""Código da melhoria → custo em brasas"""

DERROTADOS_COM_BRASA = 60
XP_POR_ANDAR_DIA = 8
XP_CONQUISTA_DIA = 40
XP_POR_ANDAR_LIVRE = 3
PARTIDAS_LIVRES_COM_XP_POR_DIA = 5


def brasas_da_partida(andar: int, derrotados: int, chefes: int, venceu: bool) -> int:
    return andar * 2 + min(derrotados, DERROTADOS_COM_BRASA) + chefes * 8 + (20 if venceu else 0)


def chefes_possiveis(andar: int, venceu: bool) -> range:
    """Quantos chefes dá pra ter vencido tendo chegado a esse andar.
    Há um chefe a cada 5 andares (no Abismo também). Passar de um andar de chefe exige
    vencê-lo; o do andar em que você parou pode ter caído e o time também, antes de descer."""
    if venceu:
        return range(CHEFES, CHEFES + 1)
    return range((andar - 1) // 5, andar // 5 + 1)


def xp_da_partida(modo: str, andar: int, venceu: bool) -> int:
    if modo == "dia":
        return andar * XP_POR_ANDAR_DIA + (XP_CONQUISTA_DIA if venceu else 0)
    return andar * XP_POR_ANDAR_LIVRE


def xp_das_masmorras(partidas: Iterable[tuple[str, date, int, bool, datetime]]) -> int:
    """partidas: (modo, dia, andar, venceu, criado_em)."""
    total = 0
    livres: dict[date, list[tuple[datetime, int]]] = defaultdict(list)
    for modo, dia, andar, venceu, criado in partidas:
        if modo == "dia":
            total += xp_da_partida("dia", andar, venceu)
        else:
            livres[dia].append((criado, andar))
    for lista in livres.values():
        for _, andar in sorted(lista)[:PARTIDAS_LIVRES_COM_XP_POR_DIA]:
            total += xp_da_partida("livre", andar, False)
    return total
