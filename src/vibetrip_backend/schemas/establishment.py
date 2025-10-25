from typing import Optional
from pydantic import BaseModel, EmailStr, Field


class EstablishmentCreate(BaseModel):
    email: EmailStr
    password: str
    name: str = Field(..., min_length=1, max_length=150)


class EstablishmentOut(BaseModel):
    id: int
    email: EmailStr
    name: str
    country: Optional[str] = None
    locality: Optional[str] = None
    place_id: Optional[str] = None
    postal_code: Optional[str] = None
    additional_info: Optional[str] = None

    class Config:
        from_attributes = True


class EstablishmentAttributes(BaseModel):
    name: Optional[str] = Field(None, min_length=1, max_length=150)

    class Config:
        from_attributes = True


class LocationUpdate(BaseModel):
    """Schema for updating establishment location from Google Places API data."""

    country: Optional[str] = Field(None, max_length=100)
    locality: Optional[str] = Field(None, max_length=100)
    place_id: Optional[str] = Field(None, max_length=255)
    postal_code: Optional[str] = Field(None, max_length=20)
    additional_info: Optional[str] = Field(
        None,
        max_length=500,
        description="Additional location details like floor, apartment, geographic references",
    )

    class Config:
        from_attributes = True
