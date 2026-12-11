"""
Modelos do Team Builder: um time (`teams`) e seus membros (`team_members`).

Cada time pertence a um usuário e tem até 6 Pokémon, cada um numa posição
(0 a 5). Guardamos nome e tipos de cada membro junto, pra conseguir montar
a análise do time (fraquezas/cobertura) sem consultar a PokéAPI de novo.
"""

import uuid
from datetime import datetime

from sqlalchemy import (
    ARRAY,
    CheckConstraint,
    DateTime,
    ForeignKey,
    Integer,
    String,
    UniqueConstraint,
    func,
)
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.database import Base

TAMANHO_MAXIMO_TIME = 6


class Team(Base):
    __tablename__ = "teams"

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), primary_key=True, default=uuid.uuid4
    )
    user_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("users.id", ondelete="CASCADE"),
        index=True,
        nullable=False,
    )
    nome: Mapped[str] = mapped_column(String(60), nullable=False)

    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )

    membros: Mapped[list["TeamMember"]] = relationship(
        back_populates="team",
        cascade="all, delete-orphan",
        order_by="TeamMember.posicao",
    )

    def __repr__(self) -> str:
        return f"<Team {self.nome}>"


class TeamMember(Base):
    __tablename__ = "team_members"
    __table_args__ = (
        UniqueConstraint("team_id", "posicao", name="uq_team_member_posicao"),
        CheckConstraint(
            f"posicao >= 0 AND posicao < {TAMANHO_MAXIMO_TIME}",
            name="ck_team_member_posicao",
        ),
    )

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), primary_key=True, default=uuid.uuid4
    )
    team_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("teams.id", ondelete="CASCADE"),
        index=True,
        nullable=False,
    )
    posicao: Mapped[int] = mapped_column(Integer, nullable=False)
    pokemon_id: Mapped[int] = mapped_column(Integer, nullable=False)
    pokemon_nome: Mapped[str] = mapped_column(String(100), nullable=False)
    tipos: Mapped[list[str]] = mapped_column(ARRAY(String(20)), nullable=False)

    team: Mapped[Team] = relationship(back_populates="membros")
