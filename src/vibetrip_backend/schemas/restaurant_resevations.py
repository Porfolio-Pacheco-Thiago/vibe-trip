from pydantic import BaseModel
from datetime import date, time


class RestaurantReservationBase(BaseModel):
    restaurant_id: int
    reservation_date: date
    reservation_time: time
    attendees: int


class RestaurantReservationCreate(RestaurantReservationBase):
    pass


class RestaurantReservationOut(BaseModel):
    id: int
    user_id: int 
    restaurant_id: int
    reservation_date: date
    reservation_time: time
    attendees: int
    review_id: int | None = None

    class Config:
        from_attributes = True