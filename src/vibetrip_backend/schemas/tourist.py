from pydantic import BaseModel, EmailStr


class TouristCreate(BaseModel):
    email: EmailStr
    password: str


class TouristOut(BaseModel):
    id: int
    email: EmailStr

    class Config:
        from_attributes = True
