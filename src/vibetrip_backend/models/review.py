from datetime import datetime
from typing import List, Optional, TYPE_CHECKING

from sqlalchemy import DateTime, ForeignKey, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship
from sqlalchemy.sql import func

from vibetrip_backend.db.base import Base

if TYPE_CHECKING:
    from vibetrip_backend.models.tourist import Tourist
    from vibetrip_backend.models.restaurant import Restaurant
    from vibetrip_backend.models.tour import Tour
    from vibetrip_backend.models.restaurant_reservation import RestaurantReservation
    from vibetrip_backend.models.tour_reservation import TourReservation
    from vibetrip_backend.models.review_like import ReviewLike
    from vibetrip_backend.models.review_image import ReviewImage
    from vibetrip_backend.models.review_response import ReviewResponse


class Review(Base):
    __tablename__ = "reviews"

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)

    # Core fields
    title: Mapped[str] = mapped_column(String(200), nullable=False)
    description: Mapped[str] = mapped_column(Text, nullable=False)  # max 10k chars validated in schema
    rating: Mapped[int] = mapped_column(Integer, nullable=False)  # 1-5

    # Note: is_verified is computed dynamically (not stored)
    # A review is verified when ALL conditions are met:
    # 1. Has a linked reservation
    # 2. The reservation date has passed
    # 3. The reservation has been confirmed by the owner (verificated = True)
    # Reviews without a reservation are always non-verified

    # Foreign keys - one of restaurant_id or tour_id must be set
    tourist_id: Mapped[int] = mapped_column(ForeignKey("tourists.id", ondelete="CASCADE"), nullable=False, index=True)
    restaurant_id: Mapped[Optional[int]] = mapped_column(
        ForeignKey("restaurants.id", ondelete="CASCADE"), nullable=True, index=True
    )
    tour_id: Mapped[Optional[int]] = mapped_column(
        ForeignKey("tours.id", ondelete="CASCADE"), nullable=True, index=True
    )

    # Optional link to reservation (for historical tracking, not verification)
    restaurant_reservation_id: Mapped[Optional[int]] = mapped_column(
        ForeignKey("restaurant_reservation.id", ondelete="SET NULL"),
        nullable=True,
        unique=True,  # Only one review per reservation
        index=True
    )
    tour_reservation_id: Mapped[Optional[int]] = mapped_column(
        ForeignKey("tour_reservation.id", ondelete="SET NULL"),
        nullable=True,
        unique=True,  # Only one review per reservation
        index=True
    )

    # Engagement field
    likes: Mapped[int] = mapped_column(Integer, nullable=False, server_default="0")

    # Timestamps
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )
    updated_at: Mapped[Optional[datetime]] = mapped_column(
        DateTime(timezone=True), onupdate=func.now(), nullable=True
    )
    
    # Relationships
    tourist: Mapped["Tourist"] = relationship("Tourist", back_populates="reviews")
    restaurant: Mapped[Optional["Restaurant"]] = relationship("Restaurant", back_populates="reviews")
    tour: Mapped[Optional["Tour"]] = relationship("Tour", back_populates="reviews")
    restaurant_reservation: Mapped[Optional["RestaurantReservation"]] = relationship(
        "RestaurantReservation", back_populates="review"
    )
    tour_reservation: Mapped[Optional["TourReservation"]] = relationship(
        "TourReservation", back_populates="review"
    )
    review_likes: Mapped[List["ReviewLike"]] = relationship("ReviewLike", back_populates="review", cascade="all, delete-orphan")
    images: Mapped[List["ReviewImage"]] = relationship("ReviewImage", back_populates="review", cascade="all, delete-orphan")
    response: Mapped[Optional["ReviewResponse"]] = relationship("ReviewResponse", back_populates="review", uselist=False, cascade="all, delete-orphan")
    
    # Ensure at least one of restaurant_id or tour_id is set
