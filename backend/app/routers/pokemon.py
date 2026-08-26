"""
Endpoints públicos de Pokémon: busca/listagem, detalhe, e aleatório.

Nenhum desses endpoints exige login — a Pokédex em si é pública,
só as funcionalidades pessoais (favoritos, reviews) vão exigir autenticação,
nas próximas fases.
"""

from fastapi import APIRouter, HTTPException, Query

from app.schemas.pokemon import PokemonDetail, SearchResponse
from app.services import pokeapi

router = APIRouter(prefix="/pokemon", tags=["pokemon"])


@router.get("", response_model=SearchResponse)
def search_pokemon(
    nome: str | None = Query(None, description="Busca parcial pelo nome"),
    numero: int | None = Query(None, description="Número exato da Pokédex"),
    tipo: str | None = Query(None, description="Ex: fire, water, grass"),
    geracao: str | None = Query(None, description="Ex: generation-i, generation-ii"),
    limit: int = Query(20, ge=1, le=100),
    offset: int = Query(0, ge=0),
):
    """Busca Pokémon com filtros combináveis, com paginação."""
    return pokeapi.search_pokemon(
        nome=nome, numero=numero, tipo=tipo, geracao=geracao, limit=limit, offset=offset
    )


@router.get("/random", response_model=PokemonDetail)
def random_pokemon():
    """Devolve um Pokémon aleatório com todos os detalhes."""
    detail = pokeapi.get_random_pokemon()
    if detail is None:
        raise HTTPException(status_code=500, detail="Falha ao buscar Pokémon aleatório")
    return detail


@router.get("/{identifier}", response_model=PokemonDetail)
def get_pokemon(identifier: str):
    """Detalhe completo de um Pokémon específico, por nome ou número."""
    detail = pokeapi.get_pokemon_detail(identifier)
    if detail is None:
        raise HTTPException(status_code=404, detail="Pokémon não encontrado")
    return detail
