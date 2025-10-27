from pydantic import BaseModel, EmailStr

from vibetrip_backend.schemas.establishment import EstablishmentOut
from vibetrip_backend.schemas.tourist import TouristOut


class LoginRequest(BaseModel):
    email: EmailStr
    password: str


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"


class TokenPayload(BaseModel):
    sub: int
    role: str


class TouristWithRoleOut(TouristOut):
    role: str


class EstablishmentWithRoleOut(EstablishmentOut):
    role: str
