"""Schemas do Maior ou Menor."""

from typing import Literal

from pydantic import BaseModel, Field

from app.services.maior_menor import RECORDE_MAXIMO

ModoMaiorMenor = Literal["misto", "peso", "altura", "velocidade", "stats"]


class PartidaIn(BaseModel):
    modo: ModoMaiorMenor
    sequencia: int = Field(ge=0, le=RECORDE_MAXIMO)


class RecordesOut(BaseModel):
    recordes: dict[str, int]
    """Recorde de cada modo (os modos sem partida ficam de fora)"""


class PartidaOut(BaseModel):
    novo_recorde: bool
    recorde: int
    xp_ganho: int
    recordes: dict[str, int]
