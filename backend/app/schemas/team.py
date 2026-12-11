"""
Schemas do Team Builder.
"""

import uuid
from datetime import datetime

from pydantic import BaseModel, Field, field_validator

from app.models.team import TAMANHO_MAXIMO_TIME


def _limpar_nome(v: str | None) -> str | None:
    if v is None:
        return v
    v = v.strip()
    if not v:
        raise ValueError("O nome do time não pode ficar vazio")
    return v


def _sem_repetidos(v: list[int] | None) -> list[int] | None:
    # "Species clause" dos jogos competitivos: o mesmo Pokémon não entra duas vezes
    if v is not None and len(set(v)) != len(v):
        raise ValueError("O mesmo Pokémon não pode aparecer duas vezes no time")
    return v


class TeamIn(BaseModel):
    """Corpo do POST (criar). A ordem de `pokemon_ids` vira a ordem no time."""

    nome: str = Field(min_length=1, max_length=60)
    pokemon_ids: list[int] = Field(default_factory=list, max_length=TAMANHO_MAXIMO_TIME)

    _valida_nome = field_validator("nome")(_limpar_nome)
    _valida_ids = field_validator("pokemon_ids")(_sem_repetidos)


class TeamUpdate(BaseModel):
    """Corpo do PUT (editar). Só o que vier preenchido é alterado."""

    nome: str | None = Field(None, min_length=1, max_length=60)
    pokemon_ids: list[int] | None = Field(None, max_length=TAMANHO_MAXIMO_TIME)

    _valida_nome = field_validator("nome")(_limpar_nome)
    _valida_ids = field_validator("pokemon_ids")(_sem_repetidos)


class TeamMemberOut(BaseModel):
    posicao: int
    pokemon_id: int
    pokemon_nome: str
    tipos: list[str]
    sprite_url: str


class TeamOut(BaseModel):
    id: uuid.UUID
    nome: str
    membros: list[TeamMemberOut]
    created_at: datetime
    updated_at: datetime
