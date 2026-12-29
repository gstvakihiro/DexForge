"""
Resultados da Grade do Dia (o tabuleiro 3×3 em que cada casa pede um Pokémon
que cumpra a regra da linha e a da coluna).

O jogo roda no navegador; quem está logado guarda aqui o resultado do dia, uma
vez por dia. As respostas de todo mundo dão a raridade de cada escolha.
"""

import uuid
from datetime import date, datetime

from sqlalchemy import ARRAY, CheckConstraint, Date, DateTime, ForeignKey, Integer, UniqueConstraint, func
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column

from app.db.database import Base


class GradeResultado(Base):
    __tablename__ = "grade_resultados"
    __table_args__ = (
        UniqueConstraint("user_id", "dia", name="uq_grade_um_por_dia"),
        CheckConstraint("acertos BETWEEN 0 AND 9", name="ck_grade_acertos"),
        CheckConstraint("palpites BETWEEN acertos AND 9", name="ck_grade_palpites"),
    )

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), index=True, nullable=False
    )
    dia: Mapped[date] = mapped_column(Date, index=True, nullable=False)
    # Pokémon de cada casa, da esquerda pra direita e de cima pra baixo (0 = casa vazia)
    respostas: Mapped[list[int]] = mapped_column(ARRAY(Integer), nullable=False)
    acertos: Mapped[int] = mapped_column(Integer, nullable=False)
    # Palpites gastos (os acertos mais os erros)
    palpites: Mapped[int] = mapped_column(Integer, nullable=False)
    criado_em: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
