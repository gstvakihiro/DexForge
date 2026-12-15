"""
Acertos do Dex do Dia (o jogo diário de adivinhar o Pokémon).

O jogo roda no navegador; quem está logado guarda aqui cada acerto, pra
calcular a sequência de dias, o XP e as conquistas. Vale um acerto por modo
por dia.
"""

import uuid
from datetime import date, datetime

from sqlalchemy import CheckConstraint, Date, DateTime, ForeignKey, Integer, String, UniqueConstraint, func
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column

from app.db.database import Base


class DexAcerto(Base):
    __tablename__ = "dex_acertos"
    __table_args__ = (
        UniqueConstraint("user_id", "dia", "modo", name="uq_dex_acerto_dia_modo"),
        CheckConstraint("modo IN ('classico', 'sombra')", name="ck_dex_modo"),
        CheckConstraint("tentativas >= 1", name="ck_dex_tentativas"),
    )

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), index=True, nullable=False
    )
    dia: Mapped[date] = mapped_column(Date, nullable=False)
    modo: Mapped[str] = mapped_column(String(10), nullable=False)
    tentativas: Mapped[int] = mapped_column(Integer, nullable=False)
    pokemon_id: Mapped[int] = mapped_column(Integer, nullable=False)
    criado_em: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
