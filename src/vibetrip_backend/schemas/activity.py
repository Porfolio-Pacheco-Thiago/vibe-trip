from pydantic import BaseModel

class ActivityOut(BaseModel):
    id: int
    titulo: str
    descripcion: str
    ubicacion:str

    # pydantic v2: usar from_attributes para leer modelos ORM
    model_config = {"from_attributes": True}


class ActivityIn(BaseModel):
    titulo: str
    descripcion: str
    ubicacion: str