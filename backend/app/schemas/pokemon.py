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


class NoEvolucao(BaseModel):
    """Um estágio da árvore de evolução (com os próximos estágios dentro)."""

    nome: str
    id: int
    condicao: str | None = None  # ex: "Nível 16", "Pedra do Fogo"
    evolui_para: list["NoEvolucao"] = []


class Forma(BaseModel):
    """Uma forma do Pokémon (ex: Mega X, Alola, Gigantamax)."""

    nome: str
    id: int
    rotulo: str
    padrao: bool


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
    especie_id: int | None = None
    nome_especie: str | None = None
    rotulo_forma: str | None = None
    arvore_evolucao: NoEvolucao | None = None
    formas: list[Forma] = []
