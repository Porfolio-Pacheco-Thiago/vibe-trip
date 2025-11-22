from datetime import datetime
from typing import List, Optional, TYPE_CHECKING

from sqlalchemy import Boolean, DateTime, ForeignKey, Integer, String, Text, UniqueConstraint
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


class Review(Base):
    __tablename__ = "reviews"
    __table_args__ = (
        # Ensure one review per tourist per restaurant
        UniqueConstraint(
            'tourist_id', 'restaurant_id',
            name='uq_tourist_restaurant_review',
            # Note: This will allow multiple NULL restaurant_id values per tourist
        ),
        # Ensure one review per tourist per tour
        UniqueConstraint(
            'tourist_id', 'tour_id',
            name='uq_tourist_tour_review',
            # Note: This will allow multiple NULL tour_id values per tourist
        ),
    )

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)

    # Core fields
    title: Mapped[str] = mapped_column(String(200), nullable=False)
    description: Mapped[str] = mapped_column(Text, nullable=False)  # max 10k chars validated in schema
    rating: Mapped[int] = mapped_column(Integer, nullable=False)  # 1-5

    # Verification status - automatically set based on reservation date
    # Reviews are verified when the reservation date has passed
    is_verified: Mapped[bool] = mapped_column(Boolean, nullable=False, server_default="false", default=False)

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
    
    # Ensure at least one of restaurant_id or tour_id is set
