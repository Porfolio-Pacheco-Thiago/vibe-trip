from datetime import datetime
from typing import List, Optional, TYPE_CHECKING

from sqlalchemy import JSON, Boolean, DateTime
from sqlalchemy import Enum as SQLEnum
from sqlalchemy import Float, ForeignKey, Index, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship
from sqlalchemy.sql import func

from vibetrip_backend.db.base import Base

if TYPE_CHECKING:
    from vibetrip_backend.models.restaurant_reservation import RestaurantReservation
    from vibetrip_backend.models.review import Review


class Restaurant(Base):
    __tablename__ = "restaurants"

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    owner_id: Mapped[int] = mapped_column(ForeignKey("owners.id"), index=True)
    description: Mapped[str] = mapped_column(Text)
    title: Mapped[str] = mapped_column(String(150))
    capacity: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    contact_email: Mapped[str] = mapped_column(String(255))

    country: Mapped[str] = mapped_column(String(100))
    locality: Mapped[str] = mapped_column(String(100))
    place_id: Mapped[str] = mapped_column(String(255))
    postal_code: Mapped[str] = mapped_column(String(20))
    additional_info: Mapped[str] = mapped_column(String(500))
    formatted_address: Mapped[str] = mapped_column(String(500))
    latitude: Mapped[float] = mapped_column(Float)
    longitude: Mapped[float] = mapped_column(Float)

    contact_phone: Mapped[Optional[str]] = mapped_column(String(50), nullable=True)
    social_networks: Mapped[Optional[List[str]]] = mapped_column(JSON, nullable=True)
    website: Mapped[Optional[str]] = mapped_column(String(500), nullable=True)
    review_score: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    verified_score: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    total_score: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    verified_reviews_count: Mapped[int] = mapped_column(Integer, nullable=False, server_default="0")
    unverified_reviews_count: Mapped[int] = mapped_column(Integer, nullable=False, server_default="0")

    menu_pdf_url: Mapped[Optional[str]] = mapped_column(String(500), nullable=True)
    menu_pdf_filename: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    menu_pdf_size: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    menu_pdf_uploaded_at: Mapped[Optional[datetime]] = mapped_column(
        DateTime(timezone=True), nullable=True
    )

    # Relationships
    reservations: Mapped[List["RestaurantReservation"]] = relationship("RestaurantReservation", back_populates="restaurant")
    reviews: Mapped[List["Review"]] = relationship("Review", back_populates="restaurant")

    __table_args__ = (Index("idx_restaurants_lat_lng", "latitude", "longitude"),)
