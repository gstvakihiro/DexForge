"""
Dashboard pessoal e conquistas. Exigem login.

- GET  /me/dashboard             → todos os números do painel + conquistas
- POST /me/conquistas/verificar  → avalia e devolve só as recém-desbloqueadas e, se for o
                                   caso, o nível novo (o frontend chama depois de cada ação)
- GET  /me/nivel                 → nível, XP e títulos
- PUT  /me/nivel/titulo          → escolhe qual título desbloqueado exibir
"""

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.db.database import get_db
from app.models.user import User
from app.routers.auth import get_current_user
from app.schemas.dashboard import (
    AtividadeRecente,
    ConquistaOut,
    ContagemTipo,
    DashboardOut,
    EscolherTituloIn,
    FontesXP,
    NivelOut,
    SubidaDeNivel,
    TituloOut,
    ProgressoGeracao,
    ResumoDashboard,
    VerificarConquistasOut,
)
from app.services import conquistas as svc_conquistas
from app.services import estatisticas, nivel as svc_nivel, pokeapi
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


def _nivel_out(n: svc_nivel.Nivel) -> NivelOut:
    return NivelOut(
        nivel=n.nivel,
        titulo=n.titulo,
        xp=n.xp,
        xp_do_nivel=n.xp_do_nivel,
        xp_do_proximo=n.xp_do_proximo,
        fontes=FontesXP(**n.fontes),
        nivel_maximo=n.nivel_maximo,
        titulo_escolhido=n.titulo_escolhido,
        titulos=[
            TituloOut(nivel=i, titulo=svc_nivel.titulo(i), desbloqueado=i <= n.nivel_maximo)
            for i in range(1, svc_nivel.NIVEL_MAXIMO + 1)
        ],
    )


def _avaliar_tudo(db: Session, user: User):
    """Conquistas primeiro (elas dão XP), depois o nível."""
    est = estatisticas.calcular(db, user)
    status_conquistas, novas = svc_conquistas.avaliar(db, user, est)
    n = svc_nivel.calcular(db, user, est)
    svc_nivel.guardar_nivel_atual(db, user, n)
    subiu = svc_nivel.registrar_subida(db, user, n)
    n.nivel_maximo = user.nivel_maximo
    return est, status_conquistas, novas, n, subiu


@router.get("/dashboard", response_model=DashboardOut)
def obter_dashboard(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    est, status, novas, n, subiu = _avaliar_tudo(db, current_user)

    recentes = sorted(est.marcacoes, key=lambda m: m.updated_at, reverse=True)[:QTD_RECENTES]

    return DashboardOut(
        nivel=_nivel_out(n),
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
        subiu_para=SubidaDeNivel(nivel=subiu[-1], titulo=svc_nivel.titulo(subiu[-1])) if subiu else None,
    )


@router.post("/conquistas/verificar", response_model=VerificarConquistasOut)
def verificar_conquistas(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    _, status, novas, n, subiu = _avaliar_tudo(db, current_user)
    return VerificarConquistasOut(
        novas=[_conquista_out(s) for s in status if s.conquista.codigo in novas],
        # Subiu vários de uma vez? Anuncia só o mais alto
        subiu_para=SubidaDeNivel(nivel=subiu[-1], titulo=svc_nivel.titulo(subiu[-1])) if subiu else None,
    )


@router.get("/nivel", response_model=NivelOut)
def obter_nivel(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    est = estatisticas.calcular(db, current_user)
    n = svc_nivel.calcular(db, current_user, est)
    svc_nivel.guardar_nivel_atual(db, current_user, n)
    return _nivel_out(n)


@router.put("/nivel/titulo", response_model=NivelOut)
def escolher_titulo(
    dados: EscolherTituloIn,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    est = estatisticas.calcular(db, current_user)
    n = svc_nivel.calcular(db, current_user, est)
    if dados.nivel is not None and not 1 <= dados.nivel <= n.nivel_maximo:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Esse título ainda não foi desbloqueado")
    current_user.titulo_escolhido = dados.nivel
    db.commit()
    db.refresh(current_user)
    return _nivel_out(svc_nivel.calcular(db, current_user, est))
