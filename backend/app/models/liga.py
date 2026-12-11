"""
Resultados do minijogo da Liga.

O jogo roda no navegador; quando a pessoa está logada, o resultado é guardado
aqui pra montar o recorde e liberar as conquistas da Liga.

Na Liga do Dia vale só a primeira tentativa de cada dia (índice único parcial).
"""

import uuid
from datetime import date, datetime

from sqlalchemy import ARRAY, CheckConstraint, Date, DateTime, ForeignKey, Index, Integer, String, func, text
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column

from app.db.database import Base

PARTIDAS_DA_LIGA = 5
REROLLS_DA_LIGA = 3


class LigaResultado(Base):
    __tablename__ = "liga_resultados"
    __table_args__ = (
        CheckConstraint("modo IN ('dia', 'livre')", name="ck_liga_modo"),
        CheckConstraint(f"vitorias >= 0 AND vitorias <= {PARTIDAS_DA_LIGA}", name="ck_liga_vitorias"),
        CheckConstraint(f"rerolls_usados >= 0 AND rerolls_usados <= {REROLLS_DA_LIGA}", name="ck_liga_rerolls"),
        CheckConstraint("(modo = 'dia') = (dia IS NOT NULL)", name="ck_liga_dia"),
        Index(
            "uq_liga_um_por_dia",
            "user_id",
            "dia",
            unique=True,
            postgresql_where=text("modo = 'dia'"),
        ),
    )

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), index=True, nullable=False
    )
    modo: Mapped[str] = mapped_column(String(10), nullable=False)
    dia: Mapped[date | None] = mapped_column(Date, nullable=True)
    vitorias: Mapped[int] = mapped_column(Integer, nullable=False)
    rerolls_usados: Mapped[int] = mapped_column(Integer, nullable=False)
    pokemon_ids: Mapped[list[int]] = mapped_column(ARRAY(Integer), nullable=False)
    criado_em: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
