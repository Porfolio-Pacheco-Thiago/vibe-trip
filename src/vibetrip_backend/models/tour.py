from decimal import Decimal
from typing import Optional

from sqlalchemy import Enum as SQLEnum
from sqlalchemy import Float, ForeignKey, Integer, Numeric, String
from sqlalchemy.orm import Mapped, mapped_column

from vibetrip_backend.db.base import Base


class Tour(Base):
    __tablename__ = "tours"

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    agency_id: Mapped[Optional[int]] = mapped_column(ForeignKey("tours_agency.id"))
    title: Mapped[str] = mapped_column(String(500))
    price: Mapped[Decimal] = mapped_column(Numeric(10, 2))
    description: Mapped[str] = mapped_column(String(2000))
    capacity: Mapped[int] = mapped_column(Integer)
    score: Mapped[Optional[Decimal]] = mapped_column(Numeric(3, 2), nullable=True)

    country: Mapped[str] = mapped_column(String(100))
    locality: Mapped[str] = mapped_column(String(100))
    place_id: Mapped[str] = mapped_column(String(255))
    postal_code: Mapped[str] = mapped_column(String(20))
    additional_info: Mapped[str] = mapped_column(String(500))
    formatted_address: Mapped[str] = mapped_column(String(500))
    latitude: Mapped[float] = mapped_column(Float)
    longitude: Mapped[float] = mapped_column(Float)
