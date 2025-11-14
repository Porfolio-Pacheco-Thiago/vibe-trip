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
    id: int
    tourist_id: int
    tour_id: int
    reservation_date: date
    reservation_time: time
    attendees: int
    review_id: int | None = None

    class Config:
        orm_mode = True