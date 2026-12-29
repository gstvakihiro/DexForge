"""
Recordes do Maior ou Menor (o jogo de dizer se o próximo Pokémon tem mais ou
menos peso, altura, velocidade ou stats). Um recorde por modo por pessoa.
"""

import uuid
from datetime import datetime

from sqlalchemy import CheckConstraint, DateTime, ForeignKey, Integer, String, func
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column

from app.db.database import Base

MODOS_MAIOR_MENOR = ("misto", "peso", "altura", "velocidade", "stats")


class MaiorMenorRecorde(Base):
    __tablename__ = "maior_menor_recordes"
    __table_args__ = (
        CheckConstraint("modo IN ('misto', 'peso', 'altura', 'velocidade', 'stats')", name="ck_maior_menor_modo"),
        CheckConstraint("recorde >= 0", name="ck_maior_menor_recorde"),
    )

    user_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), primary_key=True
    )
    modo: Mapped[str] = mapped_column(String(10), primary_key=True)
    recorde: Mapped[int] = mapped_column(Integer, nullable=False)
    atualizado_em: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())
