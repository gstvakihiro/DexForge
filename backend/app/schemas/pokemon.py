"""
Schemas Pydantic: formato dos dados de Pokémon que a nossa API devolve.
"""

from pydantic import BaseModel


class PokemonSummary(BaseModel):
    """Versão resumida — usada na listagem/busca (grid de cards)."""

    id: int
    nome: str
    sprite_url: str
    tipos: list[str] = []


class SearchResponse(BaseModel):
    """Resposta da busca: os resultados da página atual + info de paginação."""

    resultados: list[PokemonSummary]
    total: int
    limit: int
    offset: int


class PokemonDetail(BaseModel):
    """Versão completa — usada na página de detalhe de um Pokémon específico."""

    id: int
    nome: str
    altura: int  # em decímetros (unidade original da PokéAPI)
    peso: int  # em hectogramas (unidade original da PokéAPI)
    tipos: list[str]
    stats: dict[str, int]
    sprite_url: str
    artwork_url: str | None
    cry_url: str | None
    cadeia_evolucao: list[str]
