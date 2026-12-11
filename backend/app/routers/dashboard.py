"""
Dashboard pessoal e conquistas. Exigem login.

- GET  /me/dashboard             → todos os números do painel + conquistas
- POST /me/conquistas/verificar  → avalia e devolve só as recém-desbloqueadas
                                   (o frontend chama depois de favoritar/capturar/salvar time)
"""

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.db.database import get_db
from app.models.user import User
from app.routers.auth import get_current_user
from app.schemas.dashboard import (
    AtividadeRecente,
    ConquistaOut,
    ContagemTipo,
    DashboardOut,
    ProgressoGeracao,
    ResumoDashboard,
    VerificarConquistasOut,
)
from app.services import conquistas as svc_conquistas
from app.services import estatisticas, pokeapi
from app.services.conquistas import ConquistaStatus

router = APIRouter(prefix="/me", tags=["dashboard"])

QTD_RECENTES = 6


def _conquista_out(s: ConquistaStatus) -> ConquistaOut:
    c = s.conquista
    return ConquistaOut(
        codigo=c.codigo,
        emoji=c.emoji,
        titulo=c.titulo,
        descricao=c.descricao,
        meta=c.meta,
        progresso=s.progresso,
        desbloqueada=s.desbloqueada_em is not None,
        desbloqueada_em=s.desbloqueada_em,
    )


@router.get("/dashboard", response_model=DashboardOut)
def obter_dashboard(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    est = estatisticas.calcular(db, current_user)
    status, novas = svc_conquistas.avaliar(db, current_user, est)

    recentes = sorted(est.marcacoes, key=lambda m: m.updated_at, reverse=True)[:QTD_RECENTES]

    return DashboardOut(
        resumo=ResumoDashboard(
            capturados=est.capturados,
            favoritos=est.favoritos,
            times=est.times,
            total_pokemon=estatisticas.TOTAL_POKEDEX_NACIONAL,
            conquistas_desbloqueadas=sum(1 for s in status if s.desbloqueada_em),
            total_conquistas=len(status),
        ),
        por_geracao=[
            ProgressoGeracao(
                geracao=codigo,
                label=label,
                regiao=regiao,
                capturados=est.capturados_na_faixa(inicio, fim),
                total=fim - inicio + 1,
            )
            for codigo, label, regiao, inicio, fim in estatisticas.GERACOES
        ],
        por_tipo=[
            ContagemTipo(tipo=t, quantidade=q) for t, q in est.tipos_capturados.most_common()
        ],
        recentes=[
            AtividadeRecente(
                pokemon_id=m.pokemon_id,
                pokemon_nome=m.pokemon_nome,
                sprite_url=pokeapi.SPRITE_URL_TEMPLATE.format(id=m.pokemon_id),
                favorito=m.favorito,
                capturado=m.capturado,
                quando=m.updated_at,
            )
            for m in recentes
        ],
        conquistas=[_conquista_out(s) for s in status],
        novas_conquistas=novas,
    )


@router.post("/conquistas/verificar", response_model=VerificarConquistasOut)
def verificar_conquistas(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    status, novas = svc_conquistas.avaliar(db, current_user)
    return VerificarConquistasOut(
        novas=[_conquista_out(s) for s in status if s.conquista.codigo in novas]
    )
