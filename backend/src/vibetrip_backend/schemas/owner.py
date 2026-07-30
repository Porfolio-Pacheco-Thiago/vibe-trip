import re
from typing import List, Optional, Union

from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator


class OwnerCreate(BaseModel):
    email: EmailStr
    password: str
    name: Optional[str] = Field(None, min_length=1, max_length=150)


class OwnerAttributes(BaseModel):
    """Schema for updating owner profile attributes (text fields only).
    
    Note: Location fields are updated via the separate /location endpoint.
    Profile picture is uploaded via multipart/form-data in the main update endpoint.
    """
    model_config = ConfigDict(from_attributes=True)

    name: Optional[str] = Field(None, min_length=1, max_length=150)
    contact_phone: Optional[str] = None
    contact_email: Optional[EmailStr] = None
    description: Optional[str] = None
    website: Optional[str] = Field(None, max_length=500)
    social_networks: Optional[List[str]] = None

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

    @field_validator("name")
    @classmethod
    def validate_name(cls, v: Optional[str]) -> Optional[str]:
        if v is not None and v.strip() == "":
            raise ValueError(
                "El nombre no puede estar vacío o contener solo espacios en blanco"
            )
        return v


class OwnerOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    email: EmailStr
    name: Optional[str] = None
    contact_phone: Optional[str] = None
    contact_email: Optional[str] = None
    social_networks: Optional[List[str]] = None
    website: Optional[str] = None
    description: Optional[str] = None
    place_id: Optional[str] = None
    formatted_address: Optional[str] = None
    latitude: Optional[float] = None
    longitude: Optional[float] = None
    country: Optional[str] = None
    locality: Optional[str] = None
    postal_code: Optional[str] = None
    additional_info: Optional[str] = None
    profile_picture_url: Optional[str] = None
    profile_picture_original_filename: Optional[str] = None
    profile_picture_file_size: Optional[int] = None
    profile_picture_mime_type: Optional[str] = None


class ProfilePictureInfo(BaseModel):
    """Schema for owner profile picture information."""
    model_config = ConfigDict(from_attributes=True)
    
    profile_picture_url: Optional[str] = None
    profile_picture_original_filename: Optional[str] = None
    profile_picture_file_size: Optional[int] = None
    profile_picture_mime_type: Optional[str] = None


class LocationUpdate(BaseModel):
    """Schema for updating owner location from Google Places API data.

    Designed to work with Google Places Autocomplete widget:
    - Frontend gets place data from Google Places API
    - Extracts place_id, coordinates, formatted_address, and components
    - Sends complete payload to this endpoint
    - User can add additional_info manually (floor, apartment, etc.)
    """

    model_config = ConfigDict(from_attributes=True)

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
