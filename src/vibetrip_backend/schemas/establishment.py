from pydantic import BaseModel, EmailStr, field_validator
from typing import Optional
import re


class EstablishmentCreate(BaseModel):
    email: EmailStr
    password: str


class EstablishmentUpdate(BaseModel):
    contact_phone: Optional[str] = None
    contact_email: Optional[EmailStr] = None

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
        
        # Remove all non-digit characters to check length
        digits_only = re.sub(r'\D', '', v)
        
        # Must have at least 10 digits (typical for most countries)
        if len(digits_only) < 10:
            raise ValueError("El número de teléfono debe tener al menos 10 dígitos")
        
        # Must not exceed 15 digits (E.164 international standard)
        if len(digits_only) > 15:
            raise ValueError("El número de teléfono no debe exceder 15 dígitos")
        
        # Validate format: optional +, digits, spaces, hyphens, parentheses, dots
        pattern = r'^\+?[\d\s\-\(\)\.]+$'
        if not re.match(pattern, v):
            raise ValueError("El formato del número de teléfono no es válido")
        
        return v


class EstablishmentOut(BaseModel):
    id: int
    email: EmailStr
    contact_phone: Optional[str] = None
    contact_email: Optional[str] = None

    class Config:
        from_attributes = True
