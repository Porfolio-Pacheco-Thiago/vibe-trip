from pydantic import BaseModel, EmailStr, ConfigDict


class TouristCreate(BaseModel):
    email: EmailStr
    password: str


class TouristOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    
    id: int
    email: EmailStr
