"""XP do Duelo de stats: vitória no Duelo do Dia vale 60; no livre, 30 (45 no Difícil),
contando só as 5 primeiras vitórias de cada dia. Derrota não dá XP."""

from collections import defaultdict
from collections.abc import Iterable
from datetime import date, datetime

XP_DUELO_DO_DIA = 60
XP_DUELO_LIVRE = {"facil": 30, "normal": 30, "dificil": 45}
VITORIAS_LIVRES_COM_XP_POR_DIA = 5


def xp_dos_duelos(partidas: Iterable[tuple[str, date, str, bool, datetime]]) -> int:
    """partidas: (modo, dia, nivel, venceu, criado_em)."""
    total = 0
    livres_por_dia: dict[date, list[tuple[datetime, str]]] = defaultdict(list)
    for modo, dia, nivel, venceu, criado in partidas:
        if not venceu:
            continue
        if modo == "dia":
            total += XP_DUELO_DO_DIA
        else:
            livres_por_dia[dia].append((criado, nivel))
    for vitorias in livres_por_dia.values():
        for _, nivel in sorted(vitorias)[:VITORIAS_LIVRES_COM_XP_POR_DIA]:
            total += XP_DUELO_LIVRE[nivel]
    return total
