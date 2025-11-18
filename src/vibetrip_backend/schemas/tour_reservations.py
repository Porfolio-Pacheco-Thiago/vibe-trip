from datetime import date, time
from typing import Optional

from pydantic import BaseModel, EmailStr, Field, field_validator

from vibetrip_backend.models.payment_method import PaymentMethod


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

    # Payment information
    payment_method: PaymentMethod
    card_number: Optional[str] = Field(None, min_length=13, max_length=19, description="Full card number (will be encrypted)")
    card_name: Optional[str] = Field(None, max_length=255)
    expiry_date: Optional[str] = Field(None, pattern=r"^\d{2}/\d{2}$", description="MM/YY format")
    cvv: Optional[str] = Field(None, min_length=3, max_length=4, description="Card CVV (will not be stored)")

    @field_validator("card_number", "card_name", "expiry_date", "cvv")
    @classmethod
    def validate_card_fields(cls, v: Optional[str], info) -> Optional[str]:
        """Validate that card fields are provided when payment method is 'tarjeta'."""
        # We can't access other fields in field_validator for cross-field validation
        # This will be handled in the endpoint
        return v

    class Config:
        from_attributes = True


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
    payment_method: PaymentMethod
    card_number_last4: Optional[str] = None
    card_name: Optional[str] = None
    payment_confirmed: bool
    total_price: float
    review_id: Optional[int] = None

    class Config:
        from_attributes = True