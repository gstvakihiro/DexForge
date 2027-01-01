"""
Masmorra do Dia: o roguelite de exploração (descer 10 andares no escuro,
montando o time pelo caminho).

- MasmorraResultado: cada partida terminada. Na Masmorra do Dia (modo 'dia') o
  mapa é o mesmo pra todo mundo e vale só a primeira partida do dia; na Partida
  livre ('livre') o mapa é novo a cada vez; no Abismo sem fundo ('infinito') os
  andares não acabam, com um chefe a cada 5.
- MasmorraProgresso: o que fica de uma partida pra outra, as brasas e as
  melhorias do Acampamento (que só valem na Partida livre).
"""

import uuid
from datetime import date, datetime

from sqlalchemy import ARRAY, Boolean, CheckConstraint, Date, DateTime, ForeignKey, Index, Integer, String, func, text
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column

from app.db.database import Base

ANDARES = 10
CHEFES = 2
"""Chefes da masmorra de 10 andares (nos andares 5 e 10)"""
ANDAR_MAXIMO_NO_ABISMO = 999
MAX_NO_TIME = 4


class MasmorraResultado(Base):
    __tablename__ = "masmorra_resultados"
    __table_args__ = (
        CheckConstraint("modo IN ('dia', 'livre', 'infinito')", name="ck_masmorra_modo"),
        CheckConstraint(f"andar >= 1 AND (modo = 'infinito' OR andar <= {ANDARES})", name="ck_masmorra_andar"),
        CheckConstraint("chefes >= 0", name="ck_masmorra_chefes"),
        Index("uq_masmorra_um_por_dia", "user_id", "dia", unique=True, postgresql_where=text("modo = 'dia'")),
    )

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), index=True, nullable=False
    )
    modo: Mapped[str] = mapped_column(String(10), nullable=False)
    dia: Mapped[date] = mapped_column(Date, index=True, nullable=False)
    andar: Mapped[int] = mapped_column(Integer, nullable=False)
    """O andar mais fundo a que chegou (10 e venceu = conquistou a masmorra)"""
    venceu: Mapped[bool] = mapped_column(Boolean, nullable=False)
    chefes: Mapped[int] = mapped_column(Integer, nullable=False)
    derrotados: Mapped[int] = mapped_column(Integer, nullable=False)
    recrutados: Mapped[int] = mapped_column(Integer, nullable=False)
    evolucoes: Mapped[int] = mapped_column(Integer, nullable=False)
    passos: Mapped[int] = mapped_column(Integer, nullable=False)
    time: Mapped[list[int]] = mapped_column(ARRAY(Integer), nullable=False)
    """Os Pokémon do time no fim da partida"""
    brasas: Mapped[int] = mapped_column(Integer, nullable=False)
    """Brasas que a partida rendeu"""
    criado_em: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())


class MasmorraProgresso(Base):
    __tablename__ = "masmorra_progresso"
    __table_args__ = (CheckConstraint("brasas >= 0", name="ck_masmorra_brasas"),)

    user_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), primary_key=True
    )
    brasas: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    melhorias: Mapped[list[str]] = mapped_column(ARRAY(String(20)), nullable=False, default=list)
    atualizado_em: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )
