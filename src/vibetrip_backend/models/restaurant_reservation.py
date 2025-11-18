from datetime import date, time
from typing import Optional, TYPE_CHECKING
from sqlalchemy import Boolean, Enum as SQLEnum, Float, ForeignKey, Integer, Date, String, Text, Time
from sqlalchemy.orm import Mapped, mapped_column, relationship

from vibetrip_backend.db.base import Base
from vibetrip_backend.models.payment_method import PaymentMethod

if TYPE_CHECKING:
    from vibetrip_backend.models.review import Review


class RestaurantReservation(Base):
    __tablename__ = "restaurant_reservation"

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("tourists.id"), nullable=False)
    restaurant_id: Mapped[int] = mapped_column(ForeignKey("restaurants.id"), nullable=False)
    reservation_date: Mapped[date] = mapped_column(Date, nullable=False)
    reservation_time: Mapped[time] = mapped_column(Time, nullable=False)
    reservation_duration: Mapped[int] = mapped_column(Integer, nullable=False)
    attendees: Mapped[int] = mapped_column(Integer, nullable=False)

    # Booking information fields
    first_name: Mapped[str] = mapped_column(String(100), nullable=False)
    last_name: Mapped[str] = mapped_column(String(100), nullable=False)
    email: Mapped[str] = mapped_column(String(255), nullable=False)
    phone: Mapped[str] = mapped_column(String(50), nullable=False)
    special_requests: Mapped[Optional[str]] = mapped_column(Text, nullable=True)

    # Payment information fields
    payment_method: Mapped[PaymentMethod] = mapped_column(SQLEnum(PaymentMethod), nullable=False)
    card_number_last4: Mapped[Optional[str]] = mapped_column(String(4), nullable=True)  # Only store last 4 digits
    card_name: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    payment_confirmed: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    total_price: Mapped[float] = mapped_column(Float, nullable=False)

    # Relaciones ORM (no crean columnas)
    user = relationship("Tourist", back_populates="restaurant_reservations")
    restaurant = relationship("Restaurant", back_populates="reservations")
    review: Mapped[Optional["Review"]] = relationship("Review", back_populates="restaurant_reservation", uselist=False)