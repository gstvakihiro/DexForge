"""Schemas da Masmorra."""

from datetime import date
from typing import Literal

from pydantic import BaseModel, Field

from app.models.masmorra import ANDAR_MAXIMO_NO_ABISMO, MAX_NO_TIME


class PartidaMasmorraIn(BaseModel):
    modo: Literal["dia", "livre", "infinito"]
    dia: date | None = None
    """Obrigatório na Masmorra do Dia (hoje ou ontem); na livre, o servidor usa hoje"""
    andar: int = Field(ge=1, le=ANDAR_MAXIMO_NO_ABISMO)
    """Até 10; no Abismo sem fundo, sem limite"""
    venceu: bool
    chefes: int = Field(ge=0, le=ANDAR_MAXIMO_NO_ABISMO)
    # Os tetos crescem com o andar (o Abismo não tem fundo): o router confere por andar
    derrotados: int = Field(ge=0, le=100_000)
    recrutados: int = Field(ge=0, le=100_000)
    evolucoes: int = Field(ge=0, le=100_000)
    passos: int = Field(ge=0, le=1_000_000)
    time: list[int] = Field(min_length=1, max_length=MAX_NO_TIME)


class ResultadoMasmorraDoDia(BaseModel):
    dia: date
    andar: int
    venceu: bool
    passos: int
    time: list[int]


class ResumoMasmorra(BaseModel):
    hoje: date
    masmorra_do_dia: ResultadoMasmorraDoDia | None
    """Sua partida da Masmorra do Dia de hoje (None = ainda não jogou)"""
    recorde_dia: int | None
    recorde_livre: int | None
    recorde_infinito: int | None
    conquistou: bool
    """Já conquistou os 10 andares alguma vez (libera o Abismo sem fundo)"""
    partidas: int
    partidas_livres_hoje: int
    """Partidas livres e no Abismo hoje: as 5 primeiras dão XP"""
    brasas: int
    melhorias: list[str]


class RegistroMasmorraOut(BaseModel):
    registrado: bool
    xp_ganho: int
    brasas_ganhas: int
    resumo: ResumoMasmorra


class MelhoriaIn(BaseModel):
    melhoria: str = Field(max_length=20)
