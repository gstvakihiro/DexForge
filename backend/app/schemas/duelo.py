"""Schemas do Duelo de stats."""

from datetime import date
from typing import Literal

from pydantic import BaseModel, Field

from app.models.duelo import CARTAS_DO_DUELO, RODADAS_DO_DUELO


class PartidaDueloIn(BaseModel):
    modo: Literal["dia", "livre"]
    dia: date | None = None
    """Obrigatório no Duelo do Dia (hoje ou ontem); no livre, o servidor usa hoje"""
    nivel: Literal["facil", "normal", "dificil"] = "normal"
    venceu: bool
    cartas: int = Field(ge=0, le=CARTAS_DO_DUELO)
    rodadas: int = Field(ge=1, le=RODADAS_DO_DUELO)
    usou_truques: bool


class ResultadoDueloDoDia(BaseModel):
    dia: date
    venceu: bool
    cartas: int
    rodadas: int


class ResumoDuelo(BaseModel):
    hoje: date
    duelo_do_dia: ResultadoDueloDoDia | None
    """Sua partida do Duelo do Dia de hoje (None = ainda não jogou)"""
    vitorias: int
    vitorias_livres_hoje: int
    """Vitórias no livre hoje: as 5 primeiras dão XP"""


class RegistroDueloOut(BaseModel):
    registrado: bool
    xp_ganho: int
    resumo: ResumoDuelo
