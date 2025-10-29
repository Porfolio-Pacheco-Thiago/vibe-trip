from decimal import Decimal
from typing import Optional

from sqlalchemy import Enum as SQLEnum
from sqlalchemy import ForeignKey, Numeric, String
from sqlalchemy.orm import Mapped, mapped_column

from vibetrip_backend.core.activity_types import ActivityType
from vibetrip_backend.db.base import Base


class Activity(Base):
    __tablename__ = "activity"

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    titulo: Mapped[str] = mapped_column(String(500), unique=True, index=True)
    descripcion: Mapped[str] = mapped_column(String(2000))
    tipo: Mapped[ActivityType] = mapped_column(SQLEnum(ActivityType), nullable=False)
    precio: Mapped[Decimal] = mapped_column(Numeric(10, 2), nullable=True)
    ubicacion: Mapped[Optional[str]] = mapped_column(String(500), nullable=True)
    telefono: Mapped[Optional[str]] = mapped_column(String(50), nullable=True)
    email: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    establishment_id: Mapped[Optional[int]] = mapped_column(
        ForeignKey("establishments.id"), nullable=True
    )
