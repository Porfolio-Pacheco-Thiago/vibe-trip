from pydantic import BaseModel
from datetime import date, time

class TourReservationBase(BaseModel):
    tour_id: int
    tourist_id: int
    date: date
    time: time
    attendees: int

class TourReservationCreate(TourReservationBase):
    pass
