from pydantic import BaseModel
from datetime import date, time

class RestaurantReservationBase(BaseModel):
    restaurant_id: int
    user_id: int
    date: date
    time: time
    attendees: int

class RestaurantReservationCreate(RestaurantReservationBase):
    pass