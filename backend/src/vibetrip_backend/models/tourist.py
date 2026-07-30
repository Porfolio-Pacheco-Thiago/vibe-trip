from sqlalchemy.orm import Mapped, mapped_column, relationship
from sqlalchemy import Boolean, DateTime, String, Integer
from datetime import datetime
from typing import Optional, List, TYPE_CHECKING
from vibetrip_backend.db.base import Base

if TYPE_CHECKING:
    from vibetrip_backend.models.tour_reservation import TourReservation
    from vibetrip_backend.models.restaurant_reservation import RestaurantReservation
    from vibetrip_backend.models.review import Review
    from vibetrip_backend.models.review_like import ReviewLike


class Tourist(Base):
    __tablename__ = "tourists"

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    email: Mapped[str] = mapped_column(String(255), unique=True, index=True)
    hashed_password: Mapped[str] = mapped_column(String(255))
    is_verified: Mapped[bool] = mapped_column(Boolean, nullable=False, server_default="0")
    verification_code: Mapped[Optional[str]] = mapped_column(nullable=True)
    code_expiration: Mapped[Optional[datetime]] = mapped_column(DateTime, nullable=True)
    first_name: Mapped[str] = mapped_column(String(100))
    last_name: Mapped[str] = mapped_column(String(100))
    gamification_points: Mapped[int] = mapped_column(Integer, nullable=False, server_default="0")
    # Relationships
    tour_reservation: Mapped[List["TourReservation"]] = relationship("TourReservation", back_populates="tourist")
    restaurant_reservations: Mapped[List["RestaurantReservation"]] = relationship("RestaurantReservation", back_populates="user")
    reviews: Mapped[List["Review"]] = relationship("Review", back_populates="tourist", cascade="all, delete-orphan")
    review_likes: Mapped[List["ReviewLike"]] = relationship("ReviewLike", back_populates="tourist", cascade="all, delete-orphan")
