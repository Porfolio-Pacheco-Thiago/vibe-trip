from datetime import date, datetime, time
from typing import Optional

from pydantic import BaseModel, EmailStr, Field

from vibetrip_backend.models.reservation_status import ReservationStatus


class ReservationOut(BaseModel):
    """Schema for restaurant reservation output."""

    id: int
    reservation_date: date
    reservation_time: time
    reservation_duration: int
    attendees: int
    status: ReservationStatus
    cancelled_at: Optional[datetime] = None

    class Config:
        from_attributes = True

class CancelledAndConfirmedByEstablishment(BaseModel):
    establishment: str
    confirmed: int
    cancelled:int 

class MaxReservationHour(BaseModel):
    hour: int
    reservations: int

class MeanReservationsForDay(BaseModel):
    mean: float
    total_days: int
     
class BestReviewedEstablishment(BaseModel):
    name: str
    mean: Optional[float] = None
     
class DailyAtendees(BaseModel):
    day: date
    atendees: int