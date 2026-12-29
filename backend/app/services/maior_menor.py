"""XP do Maior ou Menor: vem só dos recordes, então não dá pra ganhar jogando sem parar."""

XP_POR_PONTO_DE_RECORDE = 5
RECORDE_MAXIMO = 1024  # dá pra comparar no máximo 1024 pares sem repetir quem já saiu


def xp_dos_recordes(recordes: dict[str, int]) -> int:
    """5 XP por ponto do recorde de cada modo."""
    return sum(recordes.values()) * XP_POR_PONTO_DE_RECORDE
