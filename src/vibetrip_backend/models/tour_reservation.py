from datetime import date, time
from typing import Optional, TYPE_CHECKING
from sqlalchemy import ForeignKey, Integer, Date, Time
from sqlalchemy.orm import Mapped, mapped_column, relationship

from vibetrip_backend.db.base import Base

if TYPE_CHECKING:
    from vibetrip_backend.models.review import Review

class TourReservation(Base):
    __tablename__ = "tour_reservation"

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    tourist_id: Mapped[int] = mapped_column(ForeignKey("tourists.id"), nullable=False)
    tour_id: Mapped[int] = mapped_column(ForeignKey("tours.id"), nullable=False)
    reservation_date: Mapped[date] = mapped_column(Date, nullable=False)
    reservation_time: Mapped[time] = mapped_column(Time, nullable=False)
    reservation_duration: Mapped[int] = mapped_column(Integer, nullable=False) 
    attendees: Mapped[int] = mapped_column(Integer, nullable=False)

    tourist = relationship("Tourist", back_populates="tour_reservation")
    tour = relationship("Tour", back_populates="reservations")
    review: Mapped[Optional["Review"]] = relationship("Review", back_populates="tour_reservation", uselist=False)