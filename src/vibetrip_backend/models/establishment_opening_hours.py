from sqlalchemy import ForeignKey, Time
from sqlalchemy.orm import Mapped, mapped_column

from vibetrip_backend.db.base import Base


class EstablishmentOpeningHours(Base):
    __tablename__ = "establishment_opening_hours"

    establishment_id: Mapped[int] = mapped_column(
        ForeignKey("establishments.id"), primary_key=True
    )
    
    monday_open_hour: Mapped[Time | None] = mapped_column(Time, nullable=True)
    monday_close_hour: Mapped[Time | None] = mapped_column(Time, nullable=True)
    
    tuesday_open_hour: Mapped[Time | None] = mapped_column(Time, nullable=True)
    tuesday_close_hour: Mapped[Time | None] = mapped_column(Time, nullable=True)
    
    wednesday_open_hour: Mapped[Time | None] = mapped_column(Time, nullable=True)
    wednesday_close_hour: Mapped[Time | None] = mapped_column(Time, nullable=True)
    
    thursday_open_hour: Mapped[Time | None] = mapped_column(Time, nullable=True)
    thursday_close_hour: Mapped[Time | None] = mapped_column(Time, nullable=True)
    
    friday_open_hour: Mapped[Time | None] = mapped_column(Time, nullable=True)
    friday_close_hour: Mapped[Time | None] = mapped_column(Time, nullable=True)
    
    saturday_open_hour: Mapped[Time | None] = mapped_column(Time, nullable=True)
    saturday_close_hour: Mapped[Time | None] = mapped_column(Time, nullable=True)
    
    sunday_open_hour: Mapped[Time | None] = mapped_column(Time, nullable=True)
    sunday_close_hour: Mapped[Time | None] = mapped_column(Time, nullable=True)
