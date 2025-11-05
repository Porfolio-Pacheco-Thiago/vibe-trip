from decimal import Decimal
from typing import Optional

from pydantic import BaseModel, field_validator

from vibetrip_backend.core.activity_types import ActivityType


class ActivityOut(BaseModel):
    id: int
    titulo: str
    descripcion: str
    tipo: ActivityType
    precio: Optional[Decimal] = None
    telefono: Optional[str] = None
    email: Optional[str] = None
    establishment_id: Optional[int] = None
    calificacion: Optional[Decimal] = None
    # pydantic v2: usar from_attributes para leer modelos ORM
    model_config = {"from_attributes": True}


class EstablishmentActivityOut(BaseModel):
    """Schema for activities returned from establishment endpoints."""
    id: int
    titulo: str
    descripcion: str
    tipo: ActivityType
    precio: Optional[Decimal]
    telefono: Optional[str]
    email: Optional[str]
    establishment_id: Optional[int]
    calificacion: Optional[float]
    # pydantic v2: usar from_attributes para leer modelos ORM
    model_config = {"from_attributes": True}


class ActivityIn(BaseModel):
    titulo: str
    descripcion: str
    tipo: ActivityType
    precio: Decimal
    telefono: Optional[str] = None
    email: Optional[str] = None

    @field_validator("precio")
    @classmethod
    def validate_precio(cls, v: Decimal) -> Decimal:
        if v < 0:
            raise ValueError("El precio no puede ser negativo")
        return v


class ActivityAttributes(BaseModel):
    """Schema for updating activity attributes."""

    titulo: Optional[str] = None
    descripcion: Optional[str] = None
    tipo: Optional[ActivityType] = None
    precio: Optional[Decimal] = None
    telefono: Optional[str] = None
    email: Optional[str] = None
    calificacion: Optional[float] = None

    @field_validator("precio")
    @classmethod
    def validate_precio(cls, v: Optional[Decimal]) -> Optional[Decimal]:
        if v is None:
            raise ValueError("El precio no puede ser nulo")
        if v < 0:
            raise ValueError("El precio no puede ser negativo")
        return v
    @field_validator("calificacion")
    @classmethod
    def validate_calificacion(cls, v: Optional[float]) -> Optional[float]:
        if v is not None:
            if v < 0:
                raise ValueError("La calificacion no puede ser negativa")
            if v > 5:
                raise ValueError("La calificacion no puede ser mayor que 5")
        return v