"""Pontuação e sequência do Dex do Dia (as mesmas regras do jogo no navegador)."""

from datetime import date, timedelta


def xp_do_acerto(tentativas: int) -> int:
    """60 XP no 1º palpite, menos 5 por palpite a mais, no mínimo 20."""
    return max(20, 60 - 5 * (tentativas - 1))


def sequencia_atual(dias: set[date], hoje: date) -> int:
    """Dias seguidos com acerto até hoje (ou até ontem, se hoje ainda não jogou)."""
    dia = hoje if hoje in dias else hoje - timedelta(days=1)
    n = 0
    while dia in dias:
        n += 1
        dia -= timedelta(days=1)
    return n


def maior_sequencia(dias: set[date]) -> int:
    melhor = 0
    for dia in dias:
        if dia - timedelta(days=1) in dias:
            continue  # não é o começo de uma sequência
        n = 1
        while dia + timedelta(days=n) in dias:
            n += 1
        melhor = max(melhor, n)
    return melhor
