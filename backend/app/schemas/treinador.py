"""Schemas do nome de treinador, do perfil público e do placar."""

import uuid
from datetime import date
from typing import Literal

from pydantic import BaseModel, Field


class TreinadorIn(BaseModel):
    nome: str = Field(min_length=1, max_length=40)
    perfil_publico: bool = True
    time_favorito_id: uuid.UUID | None = None


class TreinadorOut(BaseModel):
    nome: str | None
    perfil_publico: bool
    time_favorito_id: uuid.UUID | None


class DisponibilidadeOut(BaseModel):
    nome: str
    disponivel: bool
    motivo: str | None = None


class HojeDoTreinador(BaseModel):
    """O que a pessoa fez hoje nos jogos diários."""

    classico: int | None = None
    """Palpites no Clássico do Dex do Dia (None = ainda não acertou)"""
    sombra: int | None = None
    liga_vitorias: int | None = None
    """Vitórias na Liga do Dia (None = ainda não jogou)"""
    liga_rerolls: int | None = None
    grade_acertos: int | None = None
    """Casas preenchidas na Grade do Dia (None = ainda não jogou)"""
    grade_raridade: int | None = None
    """Pontos de raridade da Grade (menor = mais original)"""
    duelo_venceu: bool | None = None
    """Venceu o Duelo do Dia? (None = ainda não jogou)"""
    duelo_cartas: int | None = None
    duelo_rodadas: int | None = None
    masmorra_andar: int | None = None
    """Andar a que chegou na Masmorra do Dia (None = ainda não jogou)"""
    masmorra_venceu: bool | None = None
    masmorra_passos: int | None = None
    abismo_recorde: int | None = None
    """Andar mais fundo no Abismo sem fundo, de todos os tempos (None = nunca jogou)"""


class MembroDoTime(BaseModel):
    pokemon_id: int
    pokemon_nome: str


class ConquistaResumo(BaseModel):
    codigo: str
    emoji: str
    titulo: str


class PerfilOut(BaseModel):
    nome: str
    nivel: int
    titulo: str
    capturados: int
    total_pokemon: int
    conquistas: int
    total_conquistas: int
    sequencia_dex: int
    melhor_liga: int | None
    grades_completas: int
    """Quantas vezes preencheu as 9 casas da Grade do Dia"""
    recorde_maior_menor: int | None
    vitorias_duelo: int
    """Vitórias no Duelo de stats, somando o do dia e o livre"""
    recorde_masmorra: int | None = None
    """Andar mais fundo na masmorra de 10 andares, do dia ou livre (None = nunca jogou)"""
    recorde_abismo: int | None = None
    """Andar mais fundo no Abismo sem fundo (None = nunca jogou)"""
    """Maior sequência no Maior ou Menor, entre todos os modos (None = nunca jogou)"""
    """Mais vitórias numa liga (None = nunca jogou)"""
    time_favorito: str | None
    time: list[MembroDoTime]
    conquistas_recentes: list[ConquistaResumo]
    mais_conquistas: int
    seguidores: int
    seguindo: int
    hoje: HojeDoTreinador
    sou_eu: bool
    eu_sigo: bool
    meu_hoje: HojeDoTreinador | None
    """O dia de quem está olhando (pra comparar), se estiver logado e não for o dono"""


class LinhaDoPlacar(BaseModel):
    posicao: int | None
    """None = ainda não jogou hoje"""
    nome: str | None
    """None = você, ainda sem nome de treinador"""
    nivel: int
    titulo: str
    eu: bool
    hoje: HojeDoTreinador


class PlacarOut(BaseModel):
    jogo: Literal["dex", "liga", "grade", "duelo", "masmorra", "abismo"]
    escopo: Literal["amigos", "todos"]
    dia: date
    linhas: list[LinhaDoPlacar]
    minha_linha: LinhaDoPlacar | None
    """Sua linha quando você está fora das linhas mostradas (só em "todos")"""
    tem_nome: bool
    perfil_publico: bool
    segue_alguem: bool
