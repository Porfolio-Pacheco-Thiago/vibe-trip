from datetime import date, datetime, time
from typing import Optional

from pydantic import BaseModel, EmailStr, Field, ConfigDict

from vibetrip_backend.models.reservation_status import ReservationStatus
from vibetrip_backend.models.gamification_points import GamificationPointsUsed


class TourReservationBase(BaseModel):
    """Base schema for tour reservations - used for creating reservations."""

    tour_id: int
    reservation_date: date
    reservation_time: time
    attendees: int = Field(gt=0, description="Number of attendees must be greater than 0")

    # Booking information
    first_name: str = Field(min_length=1, max_length=100)
    last_name: str = Field(min_length=1, max_length=100)
    email: EmailStr
    phone: str = Field(min_length=1, max_length=50)
    special_requests: Optional[str] = None
    
    # Gamification points used for discount
    gamification_points_used: Optional[GamificationPointsUsed] = None

    model_config = ConfigDict(from_attributes=True)


class TourReservationBaseOut(BaseModel):
    """Schema for tour reservation output."""

    id: int
    tourist_id: int
    first_name: str
    last_name: str
    email: str
    phone: str
    tour_id: int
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


class TourReservationVerify(BaseModel):
    """Schema for verifying a tour reservation."""
    
    verification_code: str = Field(min_length=4, max_length=4, description="4-character alphanumeric verification code")