"""Schemas da Liga (resultados e recorde)."""

from datetime import date, datetime
from typing import Literal

from pydantic import BaseModel, Field, field_validator, model_validator

from app.models.liga import PARTIDAS_DA_LIGA, REROLLS_DA_LIGA

TOTAL_ESPECIES = 1025


class LigaResultadoIn(BaseModel):
    modo: Literal["dia", "livre"]
    dia: date | None = None
    vitorias: int = Field(ge=0, le=PARTIDAS_DA_LIGA)
    rerolls_usados: int = Field(ge=0, le=REROLLS_DA_LIGA)
    pokemon_ids: list[int] = Field(min_length=6, max_length=6)

    @field_validator("pokemon_ids")
    @classmethod
    def ids_validos(cls, ids: list[int]) -> list[int]:
        if len(set(ids)) != len(ids):
            raise ValueError("O time não pode ter Pokémon repetido")
        if any(not 1 <= i <= TOTAL_ESPECIES for i in ids):
            raise ValueError(f"Os Pokémon da Liga vão de 1 a {TOTAL_ESPECIES}")
        return ids

    @model_validator(mode="after")
    def dia_so_na_liga_do_dia(self):
        if (self.modo == "dia") != (self.dia is not None):
            raise ValueError("Informe o dia só (e sempre) na Liga do Dia")
        return self


class LigaResultadoOut(BaseModel):
    modo: str
    dia: date | None
    vitorias: int
    rerolls_usados: int
    pokemon_ids: list[int]
    criado_em: datetime

    model_config = {"from_attributes": True}


class RecordeLiga(BaseModel):
    ligas_jogadas: int
    melhor: int
    """Maior número de vitórias numa liga (5 = campeão)"""
    titulos: int
    hoje: date
    """O dia da Liga do Dia, no horário de Brasília"""
    resultado_de_hoje: LigaResultadoOut | None


class RegistroLigaOut(BaseModel):
    registrado: bool
    """False quando a Liga do Dia já tinha um resultado (vale a primeira tentativa)"""
    resultado: LigaResultadoOut
    recorde: RecordeLiga
    xp_ganho: int
    """XP que esta liga rendeu (0 se não contou: Liga do Dia repetida ou passou do limite de ligas livres)"""
