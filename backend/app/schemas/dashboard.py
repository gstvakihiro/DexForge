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


class TituloOut(BaseModel):
    nivel: int
    titulo: str
    desbloqueado: bool


class FontesXP(BaseModel):
    pokedex: int
    geracoes: int
    conquistas: int
    liga: int
    dex: int
    grade: int
    maior_menor: int
    duelo: int
    masmorra: int


class NivelOut(BaseModel):
    nivel: int
    titulo: str
    """O título exibido: o escolhido pela pessoa ou, se nenhum, o do nível atual"""
    xp: int
    xp_do_nivel: int
    xp_do_proximo: int | None
    """None no nível máximo"""
    fontes: FontesXP
    nivel_maximo: int
    titulo_escolhido: int | None
    titulos: list[TituloOut]


class SubidaDeNivel(BaseModel):
    nivel: int
    titulo: str


class EscolherTituloIn(BaseModel):
    nivel: int | None
    """Nível do título a exibir; None volta a mostrar o do nível atual"""


class DashboardOut(BaseModel):
    nivel: NivelOut
    resumo: ResumoDashboard
    por_geracao: list[ProgressoGeracao]
    por_tipo: list[ContagemTipo]
    recentes: list[AtividadeRecente]
    conquistas: list[ConquistaOut]
    novas_conquistas: list[str]
    subiu_para: SubidaDeNivel | None = None


class VerificarConquistasOut(BaseModel):
    """Só as conquistas recém-desbloqueadas (pra mostrar um aviso na tela)."""

    novas: list[ConquistaOut]
    subiu_para: SubidaDeNivel | None = None
    """Preenchido quando a pessoa acabou de passar do maior nível que já tinha"""
