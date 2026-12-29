"""Schemas da Grade do Dia."""

from datetime import date

from pydantic import BaseModel, Field, field_validator


class ResultadoGradeIn(BaseModel):
    dia: date
    respostas: list[int] = Field(min_length=9, max_length=9)
    """Pokémon de cada casa (0 = vazia), da esquerda pra direita e de cima pra baixo"""
    palpites: int = Field(ge=0, le=9)

    @field_validator("respostas")
    @classmethod
    def _respostas_validas(cls, respostas: list[int]) -> list[int]:
        if any(not 0 <= r <= 1025 for r in respostas):
            raise ValueError("Pokémon fora da Pokédex Nacional")
        preenchidas = [r for r in respostas if r]
        if len(preenchidas) != len(set(preenchidas)):
            raise ValueError("O mesmo Pokémon não pode estar em duas casas")
        return respostas


class ResultadoGradeOut(BaseModel):
    dia: date
    respostas: list[int]
    acertos: int
    palpites: int
    raridade: list[int | None]
    """% dos jogadores do dia que escolheram o mesmo Pokémon em cada casa"""
    pontos_raridade: int
    """Soma das raridades (casa vazia = 100): quanto menor, mais original"""
    jogadores: int


class RegistroGradeOut(BaseModel):
    registrado: bool
    xp_ganho: int
    resultado: ResultadoGradeOut
