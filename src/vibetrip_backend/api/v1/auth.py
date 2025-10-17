# src/vibetrip_backend/api/v1/auth.py
from fastapi import APIRouter, Depends, HTTPException, status
from passlib.context import CryptContext
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from vibetrip_backend.core.security import create_access_token
from vibetrip_backend.db.session import get_session
from vibetrip_backend.models.user import User
from vibetrip_backend.schemas.auth import LoginIn, SignupIn, TokenOut

router = APIRouter()

# Usamos solo argon2
pwd_context = CryptContext(
    schemes=["argon2"],
    deprecated="auto",
)


def _hash_password(raw: str) -> str:
    # (Podés dejar una validación mínima de longitud si querés)
    if len(raw) < 8:
        raise HTTPException(status_code=400, detail="Password muy corto (mín 8).")
    return pwd_context.hash(raw)


def _verify_password(raw: str, hashed: str) -> bool:
    return pwd_context.verify(raw, hashed)


@router.post("/signup", response_model=TokenOut)
async def signup(payload: SignupIn, db: AsyncSession = Depends(get_session)):
    existing = await db.execute(select(User).where(User.email == payload.email))
    if existing.scalar_one_or_none():
        raise HTTPException(status_code=400, detail="Email ya registrado")

    user = User(email=payload.email, hashed_password=_hash_password(payload.password))
    try:
        db.add(user)
        await db.commit()
        await db.refresh(user)
    except IntegrityError:
        await db.rollback()
        raise HTTPException(status_code=400, detail="Email ya registrado")
    except Exception:
        await db.rollback()
        raise

    return TokenOut(access_token=create_access_token(str(user.id)))


@router.post("/login", response_model=TokenOut)
async def login(payload: LoginIn, db: AsyncSession = Depends(get_session)):
    q = await db.execute(select(User).where(User.email == payload.email))
    user = q.scalar_one_or_none()
    if not user or not _verify_password(payload.password, user.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED, detail="Credenciales inválidas"
        )
    return TokenOut(access_token=create_access_token(str(user.id)))
