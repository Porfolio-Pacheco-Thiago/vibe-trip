from sqlalchemy import String, Numeric, Enum as SQLEnum, ForeignKey
from sqlalchemy.orm import Mapped, mapped_column
from decimal import Decimal
from typing import Optional

from vibetrip_backend.db.base import Base
from vibetrip_backend.core.activity_types import ActivityType


class Activity(Base):
    __tablename__ = "activity"

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    titulo: Mapped[str] = mapped_column(String(500), unique=True, index=True)
    descripcion: Mapped[str] = mapped_column(String(2000))
    tipo: Mapped[ActivityType] = mapped_column(SQLEnum(ActivityType), nullable=False)
    ubicacion: Mapped[str] = mapped_column(String(500), nullable=True)
    precio: Mapped[Decimal] = mapped_column(Numeric(10, 2), nullable=True)
    telefono: Mapped[str] = mapped_column(String(50), nullable=True)
    email: Mapped[str] = mapped_column(String(255), nullable=True)
    establishment_id: Mapped[Optional[int]] = mapped_column(ForeignKey("establishments.id"), nullable=True)
