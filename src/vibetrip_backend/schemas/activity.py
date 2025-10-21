from pydantic import BaseModel
from typing import Optional
from decimal import Decimal

from vibetrip_backend.core.activity_types import ActivityType


class ActivityOut(BaseModel):
    id: int
    titulo: str
    descripcion: str
    tipo: ActivityType
    ubicacion: Optional[str]
    precio: Optional[Decimal]

    # pydantic v2: usar from_attributes para leer modelos ORM
    model_config = {"from_attributes": True}


class ActivityIn(BaseModel):
    titulo: str
    descripcion: str
    tipo: ActivityType
    ubicacion: str
    precio: Optional[Decimal] = None
