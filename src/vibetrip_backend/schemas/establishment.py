from pydantic import BaseModel, EmailStr


class EstablishmentCreate(BaseModel):
    email: EmailStr
    password: str


class EstablishmentOut(BaseModel):
    id: int
    email: EmailStr

    class Config:
        from_attributes = True
