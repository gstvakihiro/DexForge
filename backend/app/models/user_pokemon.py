"""
Modelo da tabela `user_pokemon`: a relação entre um usuário e um Pokémon.

Uma linha por par (usuário, Pokémon), com duas marcações independentes:
- favorito: o usuário marcou com ❤️
- capturado: faz parte da coleção pessoal dele (o "já peguei")

Se as duas marcações ficarem falsas, a linha é apagada — assim a tabela
só guarda o que realmente importa.
"""

import uuid
from datetime import datetime

from sqlalchemy import (
    ARRAY,
    Boolean,
    DateTime,
    ForeignKey,
    Integer,
    String,
    UniqueConstraint,
    func,
)
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column

from app.db.database import Base


class UserPokemon(Base):
    __tablename__ = "user_pokemon"
    __table_args__ = (
        UniqueConstraint("user_id", "pokemon_id", name="uq_user_pokemon"),
    )

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), primary_key=True, default=uuid.uuid4
    )
    user_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("users.id", ondelete="CASCADE"),
        index=True,
        nullable=False,
    )

    # Número da Pokédex (ID da PokéAPI). Guardamos o nome junto pra conseguir
    # listar a coleção sem precisar consultar a PokéAPI de novo.
    pokemon_id: Mapped[int] = mapped_column(Integer, nullable=False)
    pokemon_nome: Mapped[str] = mapped_column(String(100), nullable=False)
    # Tipos do Pokémon, usados no dashboard (distribuição por tipo).
    # Pode ser nulo em registros antigos: o dashboard preenche na primeira vez.
    tipos: Mapped[list[str] | None] = mapped_column(ARRAY(String(20)), nullable=True)

    favorito: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    capturado: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)

    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )

    def __repr__(self) -> str:
        return f"<UserPokemon user={self.user_id} pokemon={self.pokemon_id}>"
