"""
Endpoints públicos de Pokémon: busca/listagem, detalhe, e aleatório.

Nenhum desses endpoints exige login — a Pokédex em si é pública,
só as funcionalidades pessoais (favoritos, reviews) vão exigir autenticação,
nas próximas fases.
"""

from fastapi import APIRouter, HTTPException, Query

import httpx

from app.schemas.pokemon import JogoOut, LocaisResponse, PokemonDetail, SearchResponse
from app.services import jogos, pokeapi

router = APIRouter(prefix="/pokemon", tags=["pokemon"])


@router.get("", response_model=SearchResponse)
def search_pokemon(
    nome: str | None = Query(None, description="Busca parcial pelo nome"),
    numero: int | None = Query(None, description="Número exato da Pokédex"),
    tipo: str | None = Query(None, description="Ex: fire, water, grass"),
    geracao: str | None = Query(None, description="Ex: generation-i, generation-ii"),
    jogo: str | None = Query(None, description="Ex: sword-shield (ver GET /pokemon/jogos)"),
    limit: int = Query(20, ge=1, le=100),
    offset: int = Query(0, ge=0),
):
    """Busca Pokémon com filtros combináveis, com paginação."""
    if jogo and jogo not in jogos.JOGOS_POR_SLUG:
        raise HTTPException(status_code=400, detail="Jogo desconhecido")
    return pokeapi.search_pokemon(
        nome=nome, numero=numero, tipo=tipo, geracao=geracao, jogo=jogo, limit=limit, offset=offset
    )


@router.get("/jogos", response_model=list[JogoOut])
def listar_jogos():
    """Jogos da série principal (do mais novo pro mais antigo) e suas Pokédex regionais."""
    return jogos.listar_jogos()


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


@router.get("/{identifier}/locais", response_model=LocaisResponse)
def locais_do_pokemon(identifier: str):
    """Onde encontrar o Pokémon em cada jogo: região, local, método, níveis e chance."""
    try:
        resultado = jogos.locais_do_pokemon(identifier)
    except httpx.HTTPError:
        raise HTTPException(status_code=502, detail="Falha ao consultar a PokéAPI")
    if resultado is None:
        raise HTTPException(status_code=404, detail="Pokémon não encontrado")
    return resultado
