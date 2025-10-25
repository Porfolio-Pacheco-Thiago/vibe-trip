from pydantic import BaseModel, EmailStr


class EstablishmentCreate(BaseModel):
    email: EmailStr
    password: str
    name: str


class EstablishmentOut(BaseModel):
    id: int
    email: EmailStr
    name: str

    class Config:
        from_attributes = True


class EstablishmentAttributes(BaseModel):
    name: str

    class Config:
        from_attributes = True
