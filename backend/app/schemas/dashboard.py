"""
Schemas do dashboard e das conquistas.
"""

from datetime import datetime

from pydantic import BaseModel


class ConquistaOut(BaseModel):
    codigo: str
    emoji: str
    titulo: str
    descricao: str
    meta: int
    progresso: int
    desbloqueada: bool
    desbloqueada_em: datetime | None


class ResumoDashboard(BaseModel):
    capturados: int
    favoritos: int
    times: int
    total_pokemon: int
    conquistas_desbloqueadas: int
    total_conquistas: int


class ProgressoGeracao(BaseModel):
    geracao: str
    label: str
    regiao: str
    capturados: int
    total: int


class ContagemTipo(BaseModel):
    tipo: str
    quantidade: int


class AtividadeRecente(BaseModel):
    pokemon_id: int
    pokemon_nome: str
    sprite_url: str
    favorito: bool
    capturado: bool
    quando: datetime


class DashboardOut(BaseModel):
    resumo: ResumoDashboard
    por_geracao: list[ProgressoGeracao]
    por_tipo: list[ContagemTipo]
    recentes: list[AtividadeRecente]
    conquistas: list[ConquistaOut]
    novas_conquistas: list[str]


class VerificarConquistasOut(BaseModel):
    """Só as conquistas recém-desbloqueadas (pra mostrar um aviso na tela)."""

    novas: list[ConquistaOut]
