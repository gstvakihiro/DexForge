"""
Partidas do Duelo de stats (o jogo de cartas: cada um vira um Pokémon, quem
está na vez escolhe um stat e o maior leva as duas cartas).

No Duelo do Dia (modo 'dia') o baralho é o mesmo pra todo mundo e vale só a
primeira partida do dia. No Duelo livre ('livre') o baralho é novo a cada vez;
guardamos o dia também, pra contar o XP das primeiras vitórias de cada dia.
"""

import uuid
from datetime import date, datetime

from sqlalchemy import Boolean, CheckConstraint, Date, DateTime, ForeignKey, Index, Integer, String, func, text
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column

from app.db.database import Base

CARTAS_DO_DUELO = 20
RODADAS_DO_DUELO = 30


class DueloResultado(Base):
    __tablename__ = "duelo_resultados"
    __table_args__ = (
        CheckConstraint("modo IN ('dia', 'livre')", name="ck_duelo_modo"),
        CheckConstraint("nivel IN ('facil', 'normal', 'dificil')", name="ck_duelo_nivel"),
        CheckConstraint(f"cartas BETWEEN 0 AND {CARTAS_DO_DUELO}", name="ck_duelo_cartas"),
        CheckConstraint(f"rodadas BETWEEN 1 AND {RODADAS_DO_DUELO}", name="ck_duelo_rodadas"),
        Index("uq_duelo_um_por_dia", "user_id", "dia", unique=True, postgresql_where=text("modo = 'dia'")),
    )

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), index=True, nullable=False
    )
    modo: Mapped[str] = mapped_column(String(10), nullable=False)
    dia: Mapped[date] = mapped_column(Date, index=True, nullable=False)
    nivel: Mapped[str] = mapped_column(String(10), nullable=False)
    venceu: Mapped[bool] = mapped_column(Boolean, nullable=False)
    # Cartas na sua mão no fim (de 0 a 20) e quantas rodadas a partida durou
    cartas: Mapped[int] = mapped_column(Integer, nullable=False)
    rodadas: Mapped[int] = mapped_column(Integer, nullable=False)
    usou_truques: Mapped[bool] = mapped_column(Boolean, nullable=False)
    criado_em: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
