from typing import Optional
from pydantic import BaseModel, EmailStr, Field


class EstablishmentCreate(BaseModel):
    email: EmailStr
    password: str
    name: str = Field(..., min_length=1, max_length=150)


class EstablishmentOut(BaseModel):
    id: int
    email: EmailStr
    name: str

    class Config:
        from_attributes = True


class EstablishmentAttributes(BaseModel):
    name: Optional[str] = Field(None, min_length=1, max_length=150)

    class Config:
        from_attributes = True
