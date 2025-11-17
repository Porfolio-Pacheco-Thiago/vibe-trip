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
    user_id: int
    first_name: str
    last_name: str
    restaurant_id: int
    reservation_date: date
    reservation_time: time
    attendees: int

    class Config:
        orm_mode = True