from pydantic import BaseModel
from datetime import date, time

class TourReservationBase(BaseModel):
    tour_id: int
    reservation_date: date
    reservation_time: time
    attendees: int

    class Config:
        orm_mode = True

class TourReservationBaseOut(BaseModel):
    tourist_id: int
    first_name:str
    last_name: str
    tour_id: int
    reservation_date: date
    reservation_time: time
    attendees: int

    class Config:
        orm_mode = True