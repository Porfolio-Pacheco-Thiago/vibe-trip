import re
from datetime import datetime
from typing import List, Optional, Union

from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator


class RestaurantCreate(BaseModel):
    description: str
    title: str
    capacity: Optional[int] = None
    contact_email: str

    country: str
    locality: str
    place_id: str
    postal_code: str
    additional_info: str
    formatted_address: str
    latitude: float
    longitude: float

    contact_phone: Optional[str] = None
    social_networks: Optional[List[str]] = None
    website: Optional[str] = None


class RestaurantAttributes(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    description: Optional[str] = None
    title: Optional[str] = None
    capacity: Optional[int] = None
    contact_phone: Optional[str] = None
    contact_email: Optional[str] = None
    social_networks: Optional[List[str]] = None
    website: Optional[str] = None

    @field_validator("social_networks", "website")
    @classmethod
    def validate_url_fields(
        cls, v: Optional[Union[List[str], str]]
    ) -> Optional[Union[List[str], str]]:
        """Validate that URLs are in valid format."""
        if v is None:
            return v

        # Handle empty string as None
        if isinstance(v, str) and v.strip() == "":
            return None

        url_pattern = r"^https?://.+\..+"

        if isinstance(v, list):
            for url in v:
                if not re.match(url_pattern, url):
                    raise ValueError(
                        f"'{url}' no es una URL válida. Debe comenzar con http:// o https://"
                    )
            return v

        if not re.match(url_pattern, v):
            raise ValueError(
                "El sitio web debe ser una URL válida (comenzar con http:// o https://)"
            )
        return v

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

        # Handle empty string as None
        if v.strip() == "":
            return None

        digits_only = re.sub(r"\D", "", v)

        if len(digits_only) < 10:
            raise ValueError("El número de teléfono debe tener al menos 10 dígitos")

        if len(digits_only) > 15:
            raise ValueError("El número de teléfono no debe exceder 15 dígitos")

        pattern = r"^\+?[\d\s\-\(\)\.]+$"
        if not re.match(pattern, v):
            raise ValueError("El formato del número de teléfono no es válido")

        return v

    @field_validator("title")
    @classmethod
    def validate_title(cls, v: Optional[str]) -> Optional[str]:
        if v is not None and v.strip() == "":
            raise ValueError(
                "El nombre no puede estar vacío o contener solo espacios en blanco"
            )
        return v


class RestaurantOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    owner_id: int
    description: str
    title: str
    capacity: Optional[int] = None

    country: str
    locality: str
    place_id: str
    postal_code: str
    additional_info: str
    formatted_address: str
    latitude: float
    longitude: float

    contact_phone: Optional[str] = None
    contact_email: Optional[str] = None
    social_networks: Optional[List[str]] = None
    website: Optional[str] = None
    review_score: Optional[float] = None
    verified_score: Optional[float] = None
    total_score: Optional[float] = None
    verified_reviews_count: int = 0
    unverified_reviews_count: int = 0

    menu_pdf_url: Optional[str] = None
    menu_pdf_filename: Optional[str] = None
    menu_pdf_size: Optional[int] = None
    menu_pdf_uploaded_at: Optional[datetime] = None


class LocationUpdate(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    place_id: Optional[str] = Field(
        None, max_length=255, description="ID for the location"
    )
    formatted_address: Optional[str] = Field(
        None,
        max_length=500,
        description="Complete formatted address",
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

    country: Optional[str] = Field(None, max_length=100)
    locality: Optional[str] = Field(None, max_length=100)
    postal_code: Optional[str] = Field(None, max_length=20)

    additional_info: Optional[str] = Field(
        None,
        max_length=500,
        description="User-provided details: floor, apartment, landmarks, etc.",
    )


class AvailabilitySlot(BaseModel):
    """Schema for a single availability time slot."""
    start_time: str  # Format: "HH:MM:SS"
    capacity: int  # Current available capacity for this slot


class WeeklyAvailabilitySlots(BaseModel):
    """Schema for weekly availability slots grouped by day of week.
    
    Example:
        {
            "monday": ["12:00:00", "13:00:00", "14:00:00"],
            "tuesday": ["12:00:00", "13:00:00", "14:00:00"],
            "wednesday": ["12:00:00", "13:00:00", "14:00:00"],
            "thursday": ["12:00:00", "13:00:00", "14:00:00"],
            "friday": ["12:00:00", "13:00:00", "14:00:00"],
            "saturday": ["12:00:00", "13:00:00", "14:00:00"],
            "sunday": ["12:00:00", "13:00:00", "14:00:00"]
        }
    """
    monday: List[str] = Field(default_factory=list, description="Available time slots for Monday (format: HH:MM:SS)")
    tuesday: List[str] = Field(default_factory=list, description="Available time slots for Tuesday (format: HH:MM:SS)")
    wednesday: List[str] = Field(default_factory=list, description="Available time slots for Wednesday (format: HH:MM:SS)")
    thursday: List[str] = Field(default_factory=list, description="Available time slots for Thursday (format: HH:MM:SS)")
    friday: List[str] = Field(default_factory=list, description="Available time slots for Friday (format: HH:MM:SS)")
    saturday: List[str] = Field(default_factory=list, description="Available time slots for Saturday (format: HH:MM:SS)")
    sunday: List[str] = Field(default_factory=list, description="Available time slots for Sunday (format: HH:MM:SS)")
