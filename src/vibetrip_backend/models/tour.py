from decimal import Decimal
from typing import Optional, List, TYPE_CHECKING

from sqlalchemy import Enum as SQLEnum
from sqlalchemy import Float, ForeignKey, Integer, Numeric, String
from sqlalchemy.orm import Mapped, mapped_column, relationship

from vibetrip_backend.db.base import Base

if TYPE_CHECKING:
    from vibetrip_backend.models.tour_reservation import TourReservation
    from vibetrip_backend.models.review import Review
    from vibetrip_backend.models.tours_agency import ToursAgency


class Tour(Base):
    __tablename__ = "tours"

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    agency_id: Mapped[Optional[int]] = mapped_column(ForeignKey("tours_agency.id"))
    title: Mapped[str] = mapped_column(String(500))
    price: Mapped[Decimal] = mapped_column(Numeric(10, 2))
    description: Mapped[str] = mapped_column(String(2000))
    capacity: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    score: Mapped[Optional[Decimal]] = mapped_column(Numeric(3, 2), nullable=True)
    verified_score: Mapped[Optional[Decimal]] = mapped_column(Numeric(3, 2), nullable=True)
    total_score: Mapped[Optional[Decimal]] = mapped_column(Numeric(3, 2), nullable=True)
    verified_reviews_count: Mapped[int] = mapped_column(Integer, nullable=False, server_default="0")
    unverified_reviews_count: Mapped[int] = mapped_column(Integer, nullable=False, server_default="0")

    country: Mapped[str] = mapped_column(String(100))
    locality: Mapped[str] = mapped_column(String(100))
    place_id: Mapped[str] = mapped_column(String(255))
    postal_code: Mapped[str] = mapped_column(String(20))
    additional_info: Mapped[str] = mapped_column(String(500))
    formatted_address: Mapped[str] = mapped_column(String(500))
    latitude: Mapped[float] = mapped_column(Float)
    longitude: Mapped[float] = mapped_column(Float)

    # Relationships
    reservations: Mapped[List["TourReservation"]] = relationship("TourReservation", back_populates="tour")
    reviews: Mapped[List["Review"]] = relationship("Review", back_populates="tour")
    agency: Mapped[Optional["ToursAgency"]] = relationship("ToursAgency")
