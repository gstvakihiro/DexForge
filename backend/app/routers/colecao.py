"""
Endpoints da coleção pessoal do usuário logado: favoritos e capturados.

Todos exigem login (header "Authorization: Bearer <access_token>").

- GET  /me/pokemon                 → lista a coleção (com filtros) + resumo
- GET  /me/pokemon/{pokemon_id}    → estado de um Pokémon específico
- PUT  /me/pokemon/{pokemon_id}    → liga/desliga favorito e/ou capturado
"""

import httpx
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.db.database import get_db
from app.models.user import User
from app.models.user_pokemon import UserPokemon
from app.routers.auth import get_current_user
from app.schemas.colecao import ColecaoResponse, MarcacaoOut, MarcacaoUpdate
from app.services import pokeapi

router = APIRouter(prefix="/me/pokemon", tags=["coleção"])

# Tamanho da Pokédex Nacional (Gen I a IX). IDs acima disso na PokéAPI
# são formas alternativas (10001+), que não contam pro progresso.
TOTAL_POKEDEX_NACIONAL = 1025


def _to_out(item: UserPokemon) -> MarcacaoOut:
    return MarcacaoOut(
        pokemon_id=item.pokemon_id,
        pokemon_nome=item.pokemon_nome,
        favorito=item.favorito,
        capturado=item.capturado,
        sprite_url=pokeapi.SPRITE_URL_TEMPLATE.format(id=item.pokemon_id),
        tipos=item.tipos or [],
        updated_at=item.updated_at,
    )


def _buscar(db: Session, user: User, pokemon_id: int) -> UserPokemon | None:
    return db.scalar(
        select(UserPokemon).where(
            UserPokemon.user_id == user.id, UserPokemon.pokemon_id == pokemon_id
        )
    )


@router.get("", response_model=ColecaoResponse)
def listar_colecao(
    filtro: str = Query("todos", pattern="^(todos|favoritos|capturados)$"),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Lista os Pokémon marcados pelo usuário, em ordem de número da Pokédex."""
    query = select(UserPokemon).where(UserPokemon.user_id == current_user.id)
    if filtro == "favoritos":
        query = query.where(UserPokemon.favorito.is_(True))
    elif filtro == "capturados":
        query = query.where(UserPokemon.capturado.is_(True))

    itens = db.scalars(query.order_by(UserPokemon.pokemon_id)).all()

    contagem = db.execute(
        select(
            func.count().filter(UserPokemon.favorito.is_(True)),
            func.count().filter(
                UserPokemon.capturado.is_(True),
                UserPokemon.pokemon_id <= TOTAL_POKEDEX_NACIONAL,
            ),
        ).where(UserPokemon.user_id == current_user.id)
    ).one()

    return ColecaoResponse(
        itens=[_to_out(i) for i in itens],
        resumo={
            "total_favoritos": contagem[0],
            "total_capturados": contagem[1],
            "total_pokemon": TOTAL_POKEDEX_NACIONAL,
        },
    )


@router.get("/{pokemon_id}", response_model=MarcacaoOut)
def obter_marcacao(
    pokemon_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    Estado de um Pokémon pro usuário. Se ele nunca foi marcado, devolve
    tudo como falso (em vez de 404), pra simplificar a vida do frontend.
    """
    item = _buscar(db, current_user, pokemon_id)
    if item is not None:
        return _to_out(item)
    return MarcacaoOut(
        pokemon_id=pokemon_id,
        pokemon_nome="",
        favorito=False,
        capturado=False,
        sprite_url=pokeapi.SPRITE_URL_TEMPLATE.format(id=pokemon_id),
    )


@router.put("/{pokemon_id}", response_model=MarcacaoOut)
def atualizar_marcacao(
    pokemon_id: int,
    dados: MarcacaoUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Liga/desliga favorito e/ou capturado. Cria a linha na primeira marcação."""
    item = _buscar(db, current_user, pokemon_id)
    novo = item is None

    if item is None:
        # Primeira marcação: confere se o Pokémon existe e pega o nome dele
        try:
            detalhe = pokeapi.get_pokemon_detail(str(pokemon_id))
        except httpx.HTTPError:
            raise HTTPException(status_code=502, detail="Falha ao consultar a PokéAPI")
        if detalhe is None:
            raise HTTPException(status_code=404, detail="Pokémon não encontrado")
        item = UserPokemon(
            user_id=current_user.id,
            pokemon_id=pokemon_id,
            pokemon_nome=detalhe["nome"],
            tipos=detalhe["tipos"],
            favorito=False,
            capturado=False,
        )
        db.add(item)

    if dados.favorito is not None:
        item.favorito = dados.favorito
    if dados.capturado is not None:
        item.capturado = dados.capturado

    resultado = _to_out(item)

    # Nada marcado? Remove a linha pra não acumular registro vazio.
    if not item.favorito and not item.capturado:
        if novo:
            db.expunge(item)  # nunca chegou a ser salvo: só descarta
        else:
            db.delete(item)
            db.commit()
        return resultado.model_copy(update={"updated_at": None})

    db.commit()
    db.refresh(item)
    return _to_out(item)
