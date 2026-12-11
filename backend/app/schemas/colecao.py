"""
Schemas da coleção pessoal (favoritos + capturados).
"""

from datetime import datetime

from pydantic import BaseModel, ConfigDict


class MarcacaoUpdate(BaseModel):
    """
    Corpo do PUT /me/pokemon/{id}. Os campos são opcionais: só o que vier
    preenchido é alterado (ex: mandar só {"favorito": true} não mexe no capturado).
    """

    favorito: bool | None = None
    capturado: bool | None = None


class MarcacaoOut(BaseModel):
    """Estado das marcações de um Pokémon pro usuário logado."""

    pokemon_id: int
    pokemon_nome: str
    favorito: bool
    capturado: bool
    sprite_url: str
    tipos: list[str] = []
    updated_at: datetime | None = None

    model_config = ConfigDict(from_attributes=True)


class ColecaoResumo(BaseModel):
    """Números gerais da coleção — usados no topo da página /colecao."""

    total_favoritos: int
    total_capturados: int
    total_pokemon: int


class ColecaoResponse(BaseModel):
    itens: list[MarcacaoOut]
    resumo: ColecaoResumo
