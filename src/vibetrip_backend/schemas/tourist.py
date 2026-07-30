from pydantic import BaseModel, EmailStr, ConfigDict
from datetime import date, datetime, time

from typing import Optional
from vibetrip_backend.models.reservation_status import ReservationStatus

class TouristCreate(BaseModel):
    email: EmailStr
    first_name: str
    last_name: str
    password: str


class TouristOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    
    id: int
    email: EmailStr
    first_name: str
    last_name: str
    gamification_points: int

class ReservationOut(BaseModel):
    reservation_id: int
    place_name: str
    reservation_date: date
    reservation_time: time
    attendees: int
    tour_id: Optional[int] = None
    restaurant_id: Optional[int] = None
    status: ReservationStatus
    cancelled_at: Optional[datetime] = None