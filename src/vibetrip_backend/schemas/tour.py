from decimal import Decimal
from typing import Optional

from pydantic import BaseModel, field_validator


class TourOut(BaseModel):
    id: int
    agency_id: int
    description: str
    title: str
    capacity: Optional[int] = None
    price: Decimal
    score: Optional[float] = None
    verified_score: Optional[float] = None
    total_score: Optional[float] = None
    verified_reviews_count: int = 0
    unverified_reviews_count: int = 0

    country: str
    locality: str
    place_id: str
    postal_code: str
    additional_info: str
    formatted_address: str
    latitude: float
    longitude: float

    model_config = {"from_attributes": True}


class TourIn(BaseModel):
    title: str
    description: str
    price: Decimal
    capacity: Optional[int] = None

    country: str
    locality: str
    place_id: str
    postal_code: str
    additional_info: str
    formatted_address: str
    latitude: float
    longitude: float

    @field_validator("price")
    @classmethod
    def validate_price(cls, v: Decimal) -> Decimal:
        if v < 0:
            raise ValueError("El precio no puede ser negativo")
        return v

    @field_validator("capacity")
    @classmethod
    def validate_capacity(cls, v: Optional[int]) -> Optional[int]:
        if v is not None and v < 0:
            raise ValueError("La capacidad no puede ser negativa")
        return v


class TourAttributes(BaseModel):
    """Schema for updating tour attributes."""

    title: Optional[str] = None
    description: Optional[str] = None
    price: Optional[Decimal] = None
    capacity: Optional[int] = None

    country: Optional[str] = None
    locality: Optional[str] = None
    place_id: Optional[str] = None
    postal_code: Optional[str] = None
    additional_info: Optional[str] = None
    formatted_address: Optional[str] = None
    latitude: Optional[float] = None
    longitude: Optional[float] = None

    @field_validator("price")
    @classmethod
    def validate_price(cls, v: Optional[Decimal]) -> Optional[Decimal]:
        if v < 0:
            raise ValueError("El precio no puede ser negativo")
        return v

    @field_validator("capacity")
    @classmethod
    def validate_capacity(cls, v: Optional[int]) -> Optional[int]:
        if v is not None and v < 0:
            raise ValueError("La capacidad no puede ser negativa")
        return v
