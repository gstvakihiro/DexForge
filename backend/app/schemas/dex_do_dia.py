"""Schemas do Dex do Dia."""

from datetime import date
from typing import Literal

from pydantic import BaseModel, Field

TOTAL_ESPECIES = 1025


class AcertoIn(BaseModel):
    dia: date
    modo: Literal["classico", "sombra"]
    tentativas: int = Field(ge=1, le=TOTAL_ESPECIES)
    pokemon_id: int = Field(ge=1, le=TOTAL_ESPECIES)


class ResumoDex(BaseModel):
    hoje: date
    sequencia: int
    acertos_de_hoje: dict[str, int]
    """Modo → quantos palpites usou (só os modos já acertados hoje)"""


class RegistroAcertoOut(BaseModel):
    registrado: bool
    """False quando aquele modo já tinha acerto no dia (vale o primeiro)"""
    xp_ganho: int
    resumo: ResumoDex
