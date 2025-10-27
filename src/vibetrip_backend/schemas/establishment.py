import re
from typing import Optional, List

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
    social_networks: Optional[List[str]] = None
    website: Optional[str] = Field(None, max_length=500)
    description: Optional[str] = None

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
    contact_phone: Optional[str] = None
    contact_email: Optional[str] = None
    name: Optional[str] = None
    social_networks: Optional[List[str]] = None
    website: Optional[str] = None
    description: Optional[str] = None
