from pydantic import BaseModel, EmailStr, ConfigDict
from datetime import date, time

class TouristCreate(BaseModel):
    email: EmailStr
    password: str


class TouristOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    
    id: int
    email: EmailStr

class ReservationOut(BaseModel):
    place_name: str
    reservation_date: date
    reservation_time: time
    attendees: int