from datetime import date, time

from sqlalchemy import Date, ForeignKey, Integer, Time, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column

from vibetrip_backend.db.base import Base


class RestaurantSlot(Base):
    """Tracks capacity for a specific restaurant slot on a specific date.
    
    Only created when a reservation exists for that slot.
    If no entry exists, the slot should show max capacity from availability config .
    """
    __tablename__ = "restaurant_slots"

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    restaurant_id: Mapped[int] = mapped_column(ForeignKey("restaurants.id"), nullable=False, index=True)
    slot_date: Mapped[date] = mapped_column(Date, nullable=False)
    start_time: Mapped[time] = mapped_column(Time, nullable=False)
    duration: Mapped[int] = mapped_column(Integer, nullable=False) 
    current_capacity: Mapped[int] = mapped_column(Integer, nullable=False)

    __table_args__ = (
        UniqueConstraint("restaurant_id", "slot_date", "start_time", name="uq_restaurant_slot"),
    )

