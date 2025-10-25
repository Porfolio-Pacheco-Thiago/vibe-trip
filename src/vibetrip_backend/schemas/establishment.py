from pydantic import BaseModel, EmailStr, ConfigDict


class EstablishmentCreate(BaseModel):
    email: EmailStr
    password: str


class EstablishmentOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    
    id: int
    email: EmailStr
