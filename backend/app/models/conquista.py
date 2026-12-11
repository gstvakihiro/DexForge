"""
Conquistas desbloqueadas por cada usuário.

As regras de cada conquista ficam no código (app/services/conquistas.py);
aqui só guardamos QUANDO o usuário desbloqueou cada uma, pelo código dela.
"""

import uuid
from datetime import datetime

from sqlalchemy import DateTime, ForeignKey, String, UniqueConstraint, func
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column

from app.db.database import Base


class UserConquista(Base):
    __tablename__ = "user_conquistas"
    __table_args__ = (UniqueConstraint("user_id", "codigo", name="uq_user_conquista"),)

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), primary_key=True, default=uuid.uuid4
    )
    user_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("users.id", ondelete="CASCADE"),
        index=True,
        nullable=False,
    )
    codigo: Mapped[str] = mapped_column(String(50), nullable=False)
    desbloqueada_em: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )
