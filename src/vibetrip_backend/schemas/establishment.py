from typing import Optional
from pydantic import BaseModel, EmailStr, Field, field_validator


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

    @field_validator('name')
    @classmethod
    def validate_name(cls, v: Optional[str]) -> Optional[str]:
        if v is not None and v.strip() == "":
            raise ValueError('El nombre no puede estar vacío o contener solo espacios en blanco')
        return v

    class Config:
        from_attributes = True
