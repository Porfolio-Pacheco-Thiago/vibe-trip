from datetime import date, datetime, time
from typing import Optional

from pydantic import BaseModel, EmailStr, Field, ConfigDict

from vibetrip_backend.models.reservation_status import ReservationStatus


class RestaurantReservationBase(BaseModel):
    """Base schema for restaurant reservations - used for creating reservations."""

    restaurant_id: int
    reservation_date: date
    reservation_time: time
    attendees: int = Field(gt=0, description="Number of attendees must be greater than 0")

    # Booking information
    first_name: str = Field(min_length=1, max_length=100)
    last_name: str = Field(min_length=1, max_length=100)
    email: EmailStr
    phone: str = Field(min_length=1, max_length=50)
    special_requests: Optional[str] = None


class RestaurantReservationCreate(RestaurantReservationBase):
    """Schema for creating a restaurant reservation."""

    pass


class RestaurantReservationOut(BaseModel):
    """Schema for restaurant reservation output."""

    id: int
    user_id: int
    first_name: str
    last_name: str
    email: str
    phone: str
    restaurant_id: int
    reservation_date: date
    reservation_time: time
    reservation_duration: int
    attendees: int
    special_requests: Optional[str] = None
    review_id: Optional[int] = None
    status: ReservationStatus
    cancelled_at: Optional[datetime] = None
    verificated: bool = False

    model_config = ConfigDict(from_attributes=True)


class RestaurantReservationVerify(BaseModel):
    """Schema for verifying a restaurant reservation."""
    
    verification_code: str = Field(min_length=6, max_length=6, description="6-character alphanumeric verification code")