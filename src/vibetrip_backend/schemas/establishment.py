import re
from typing import Optional

from pydantic import BaseModel, EmailStr, ConfigDict, Field, field_validator


class EstablishmentCreate(BaseModel):
    email: EmailStr
    password: str
    name: Optional[str] = Field(None, min_length=1, max_length=150)


class EstablishmentAttributes(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    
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

    @field_validator("name")
    @classmethod
    def validate_name(cls, v: Optional[str]) -> Optional[str]:
        if v is not None and v.strip() == "":
            raise ValueError(
                "El nombre no puede estar vacío o contener solo espacios en blanco"
            )
        return v


class EstablishmentOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    
    id: int
    email: EmailStr

    # Profile fields
    name: Optional[str] = None
    contact_phone: Optional[str] = None
    contact_email: Optional[str] = None

    # Location fields - Google Places integration
    place_id: Optional[str] = None
    formatted_address: Optional[str] = None
    latitude: Optional[float] = None
    longitude: Optional[float] = None
    country: Optional[str] = None
    locality: Optional[str] = None
    postal_code: Optional[str] = None
    additional_info: Optional[str] = None

    class Config:
        from_attributes = True


class LocationUpdate(BaseModel):
    """Schema for updating establishment location from Google Places API data.

    Designed to work with Google Places Autocomplete widget:
    - Frontend gets place data from Google Places API
    - Extracts place_id, coordinates, formatted_address, and components
    - Sends complete payload to this endpoint
    - User can add additional_info manually (floor, apartment, etc.)
    """

    # Google Places core fields
    place_id: Optional[str] = Field(
        None, max_length=255, description="Google Places ID for the location"
    )
    formatted_address: Optional[str] = Field(
        None,
        max_length=500,
        description="Complete formatted address from Google Places API",
    )
    latitude: Optional[float] = Field(
        None,
        ge=-90.0,
        le=90.0,
        description="Latitude coordinate for map pin placement",
    )
    longitude: Optional[float] = Field(
        None,
        ge=-180.0,
        le=180.0,
        description="Longitude coordinate for map pin placement",
    )

    # Address component fields
    country: Optional[str] = Field(None, max_length=100)
    locality: Optional[str] = Field(None, max_length=100)
    postal_code: Optional[str] = Field(None, max_length=20)

    # User-provided additional information
    additional_info: Optional[str] = Field(
        None,
        max_length=500,
        description="User-provided details: floor, apartment, landmarks, etc.",
    )

    class Config:
        from_attributes = True
