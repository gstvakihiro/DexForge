"""
Quem segue quem. Seguir não precisa de aceite (como no Instagram), mas só dá
pra seguir quem tem nome de treinador e perfil público.
"""

import uuid
from datetime import datetime

from sqlalchemy import CheckConstraint, DateTime, ForeignKey, func
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column

from app.db.database import Base


class Seguindo(Base):
    __tablename__ = "seguindo"
    __table_args__ = (CheckConstraint("seguidor_id <> seguido_id", name="ck_nao_segue_a_si"),)

    seguidor_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), primary_key=True
    )
    seguido_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), primary_key=True, index=True
    )
    criado_em: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
