"""
Endpoints do Team Builder. Todos exigem login.

- GET    /me/teams          → lista os times do usuário
- POST   /me/teams          → cria um time
- GET    /me/teams/{id}     → um time específico
- PUT    /me/teams/{id}     → renomeia e/ou troca os membros
- DELETE /me/teams/{id}     → apaga o time
"""

import uuid

import httpx
from fastapi import APIRouter, Depends, HTTPException, Response, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session, selectinload

from app.db.database import get_db
from app.models.team import Team, TeamMember
from app.models.user import User
from app.routers.auth import get_current_user
from app.schemas.team import TeamIn, TeamMemberOut, TeamOut, TeamUpdate
from app.services import pokeapi

router = APIRouter(prefix="/me/teams", tags=["times"])

# Limite de times por usuário, só pra evitar abuso
MAX_TIMES_POR_USUARIO = 30


def _to_out(team: Team) -> TeamOut:
    return TeamOut(
        id=team.id,
        nome=team.nome,
        created_at=team.created_at,
        updated_at=team.updated_at,
        membros=[
            TeamMemberOut(
                posicao=m.posicao,
                pokemon_id=m.pokemon_id,
                pokemon_nome=m.pokemon_nome,
                tipos=m.tipos,
                sprite_url=pokeapi.SPRITE_URL_TEMPLATE.format(id=m.pokemon_id),
            )
            for m in team.membros
        ],
    )


def _montar_membros(pokemon_ids: list[int]) -> list[TeamMember]:
    """Busca nome e tipos de cada Pokémon (com cache) e monta os membros em ordem."""
    membros = []
    for posicao, pokemon_id in enumerate(pokemon_ids):
        try:
            detalhe = pokeapi.get_pokemon_detail(str(pokemon_id))
        except httpx.HTTPError:
            raise HTTPException(status_code=502, detail="Falha ao consultar a PokéAPI")
        if detalhe is None:
            raise HTTPException(
                status_code=404, detail=f"Pokémon #{pokemon_id} não encontrado"
            )
        membros.append(
            TeamMember(
                posicao=posicao,
                pokemon_id=detalhe["id"],
                pokemon_nome=detalhe["nome"],
                tipos=detalhe["tipos"],
            )
        )
    return membros


def _buscar_time(db: Session, user: User, team_id: uuid.UUID) -> Team:
    team = db.scalar(
        select(Team)
        .options(selectinload(Team.membros))
        .where(Team.id == team_id, Team.user_id == user.id)
    )
    # 404 também quando o time é de outra pessoa: não revelamos que ele existe
    if team is None:
        raise HTTPException(status_code=404, detail="Time não encontrado")
    return team


@router.get("", response_model=list[TeamOut])
def listar_times(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    times = db.scalars(
        select(Team)
        .options(selectinload(Team.membros))
        .where(Team.user_id == current_user.id)
        .order_by(Team.updated_at.desc())
    ).all()
    return [_to_out(t) for t in times]


@router.post("", response_model=TeamOut, status_code=status.HTTP_201_CREATED)
def criar_time(
    dados: TeamIn,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    quantidade = db.scalar(
        select(func.count()).select_from(Team).where(Team.user_id == current_user.id)
    )
    if quantidade >= MAX_TIMES_POR_USUARIO:
        raise HTTPException(
            status_code=400,
            detail=f"Limite de {MAX_TIMES_POR_USUARIO} times atingido",
        )

    team = Team(user_id=current_user.id, nome=dados.nome)
    team.membros = _montar_membros(dados.pokemon_ids)
    db.add(team)
    db.commit()
    db.refresh(team)
    return _to_out(team)


@router.get("/{team_id}", response_model=TeamOut)
def obter_time(
    team_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return _to_out(_buscar_time(db, current_user, team_id))


@router.put("/{team_id}", response_model=TeamOut)
def atualizar_time(
    team_id: uuid.UUID,
    dados: TeamUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    team = _buscar_time(db, current_user, team_id)

    if dados.nome is not None:
        team.nome = dados.nome

    if dados.pokemon_ids is not None:
        novos = _montar_membros(dados.pokemon_ids)
        # Apaga os membros antigos antes de inserir os novos, senão a
        # constraint de posição única (team_id, posicao) reclama
        team.membros.clear()
        db.flush()
        team.membros.extend(novos)

    # Garante que o updated_at muda mesmo quando só os membros mudaram
    team.updated_at = func.now()
    db.commit()
    db.refresh(team)
    return _to_out(team)


@router.delete("/{team_id}", status_code=status.HTTP_204_NO_CONTENT)
def apagar_time(
    team_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    team = _buscar_time(db, current_user, team_id)
    db.delete(team)
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)
