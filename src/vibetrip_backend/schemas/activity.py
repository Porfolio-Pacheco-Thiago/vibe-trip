from pydantic import BaseModel
from typing import Optional

class ActivityOut(BaseModel):
    id: int
    titulo: str
    descripcion: str
    ubicacion: Optional[str]

    # pydantic v2: usar from_attributes para leer modelos ORM
    model_config = {"from_attributes": True}


class ActivityIn(BaseModel):
    titulo: str
    descripcion: str
    ubicacion: str