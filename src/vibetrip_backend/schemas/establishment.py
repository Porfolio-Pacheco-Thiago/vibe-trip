import re
from typing import Optional

from pydantic import BaseModel, EmailStr, Field, field_validator


class EstablishmentCreate(BaseModel):
    email: EmailStr
    password: str
    name: str = Field(..., min_length=1, max_length=150)


class EstablishmentAttributes(BaseModel):
    contact_phone: Optional[str] = None
    contact_email: Optional[EmailStr] = None
    name: Optional[str] = Field(None, min_length=1, max_length=150)

    @field_validator("contact_phone")
    @classmethod
    def validate_phone(cls, v: Optional[str]) -> Optional[str]:
        """
        Validate phone number format:
        - Must have at least 10 digits
        - Can contain country code (e.g., +54)
        - Can contain area code in parentheses (e.g., (11))
        - Can contain spaces, hyphens, and dots as separators
        """
        if v is None:
            return v

        digits_only = re.sub(r"\D", "", v)

        if len(digits_only) < 10:
            raise ValueError("El número de teléfono debe tener al menos 10 dígitos")

        if len(digits_only) > 15:
            raise ValueError("El número de teléfono no debe exceder 15 dígitos")

        pattern = r"^\+?[\d\s\-\(\)\.]+$"
        if not re.match(pattern, v):
            raise ValueError("El formato del número de teléfono no es válido")

        return v

    @field_validator('name')
    @classmethod
    def validate_name(cls, v: Optional[str]) -> Optional[str]:
        if v is not None and v.strip() == "":
            raise ValueError('El nombre no puede estar vacío o contener solo espacios en blanco')
        return v

    class Config:
        from_attributes = True


class EstablishmentOut(BaseModel):
    id: int
    email: EmailStr
    contact_phone: Optional[str] = None
    contact_email: Optional[str] = None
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
