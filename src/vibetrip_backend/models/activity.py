from sqlalchemy import String
from sqlalchemy.orm import Mapped, mapped_column

from vibetrip_backend.db.base import Base


class Activity(Base):
    __tablename__ = "activity"

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    titulo: Mapped[str] = mapped_column(String(500), unique=True, index=True)
    descripcion: Mapped[str] = mapped_column(String(2000))
    ubicacion: Mapped[str] = mapped_column(String(500), nullable=True) 