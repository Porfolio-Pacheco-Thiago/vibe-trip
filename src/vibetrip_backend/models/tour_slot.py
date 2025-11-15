from datetime import date, time

from sqlalchemy import Date, ForeignKey, Integer, Time, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column

from vibetrip_backend.db.base import Base


class TourSlot(Base):
    """Tracks capacity for a specific tour slot on a specific date.
    
    Only created when a reservation exists for that slot.
    If no entry exists, the slot should show max capacity from availability config.
    """
    __tablename__ = "tour_slots"

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    tour_id: Mapped[int] = mapped_column(ForeignKey("tours.id"), nullable=False, index=True)
    slot_date: Mapped[date] = mapped_column(Date, nullable=False)
    start_time: Mapped[time] = mapped_column(Time, nullable=False)
    duration: Mapped[int] = mapped_column(Integer, nullable=False) 
    current_capacity: Mapped[int] = mapped_column(Integer, nullable=False)

    __table_args__ = (
        UniqueConstraint("tour_id", "slot_date", "start_time", name="uq_tour_slot"),
    )

