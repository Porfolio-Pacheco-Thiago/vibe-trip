from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.security import OAuth2PasswordRequestForm
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from vibetrip_backend.core.security import create_access_token, verify_password
from vibetrip_backend.db.session import get_session
from vibetrip_backend.models.establishment import Establishment
from vibetrip_backend.models.tourist import Tourist

router = APIRouter()


@router.post(
    "/token",
    summary="Login (cualquier rol) - devuelve JWT",
)
async def login(
    form_data: OAuth2PasswordRequestForm = Depends(),
    db: AsyncSession = Depends(get_session),
):
    """
    Usa OAuth2PasswordRequestForm para que /docs funcione con el botón "Authorize".
    form_data.username = email, form_data.password = password
    """
    email = form_data.username
    password = form_data.password

    result = await db.execute(select(Tourist).where(Tourist.email == email))
    user = result.scalar_one_or_none()
    role = "tourist"

    if not user:
        result = await db.execute(
            select(Establishment).where(Establishment.email == email)
        )
        user = result.scalar_one_or_none()
        role = "establishment" if user else None

    if not user or not verify_password(password, user.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED, detail="Credenciales inválidas"
        )

    token = create_access_token(sub=str(user.id), role=role)
    return {"access_token": token, "token_type": "bearer"}
