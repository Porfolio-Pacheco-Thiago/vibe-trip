from datetime import date, datetime, time
from decimal import Decimal
from typing import Optional, TYPE_CHECKING
from sqlalchemy import ForeignKey, Integer, Date, String, Text, Time, Enum as SQLEnum, DateTime, Boolean, Numeric
from sqlalchemy.orm import Mapped, mapped_column, relationship

from vibetrip_backend.db.base import Base
from vibetrip_backend.models.reservation_status import ReservationStatus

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

    # Reservation status fields
    status: Mapped[ReservationStatus] = mapped_column(
        SQLEnum('confirmed', 'cancelled', name='reservationstatus', native_enum=True),
        nullable=False,
        default=ReservationStatus.CONFIRMED,
        server_default='confirmed'
    )
    cancelled_at: Mapped[Optional[datetime]] = mapped_column(DateTime, nullable=True)

    # Verification code for reservation confirmation
    verification_code: Mapped[str] = mapped_column(String(4), unique=True, index=True, nullable=False)
    verificated: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False, server_default='false')
    
    # Final price after discount (if any)
    final_price: Mapped[Decimal] = mapped_column(Numeric(10, 2), nullable=False, default=Decimal("1.0"), server_default='1.0')

    # Relaciones ORM (no crean columnas)
    user = relationship("Tourist", back_populates="restaurant_reservations")
    restaurant = relationship("Restaurant", back_populates="reservations")
    review: Mapped[Optional["Review"]] = relationship("Review", back_populates="restaurant_reservation", uselist=False)