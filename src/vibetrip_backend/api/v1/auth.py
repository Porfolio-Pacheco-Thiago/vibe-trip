from typing import Union, Any, Dict

from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.security import OAuth2PasswordRequestForm, HTTPAuthorizationCredentials
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from datetime import datetime, timedelta, timezone
import random
import string

from vibetrip_backend.core.security import (
    get_current_user,
    get_subject_and_role,
    bearer_scheme,
    get_current_establishment,
)
from vibetrip_backend.core.roles import ROLES
from vibetrip_backend.core.security import create_access_token, verify_password
from vibetrip_backend.core.mailer import send_email
from vibetrip_backend.db.session import get_session
from vibetrip_backend.models.establishment import Establishment
from vibetrip_backend.models.tourist import Tourist
from vibetrip_backend.schemas.auth import (
    EstablishmentWithRoleOut,
    TokenResponse,
    TouristWithRoleOut,
)
from vibetrip_backend.schemas.establishment import EstablishmentAttributes, EstablishmentOut
from pydantic import ValidationError

router = APIRouter()


def generate_verification_code(length: int = 6) -> str:
    """Genera un código alfanumérico aleatorio"""
    return ''.join(random.choices(string.ascii_uppercase + string.digits, k=length))


@router.post(
    "/token",
    summary="Login (cualquier rol) - devuelve JWT",
    response_model=TokenResponse,
)
async def login_for_access_token(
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
    role = ROLES.TOURIST

    if not user:
        result = await db.execute(
            select(Establishment).where(Establishment.email == email)
        )
        user = result.scalar_one_or_none()
        role = ROLES.ESTABLISHMENT if user else None

    if not user or not verify_password(password, user.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED, detail="Credenciales inválidas"
        )
    
    ################ ESTO SE COMENTA PARA ANULAR LA VERIFICACION DE CUENTA AL LOGEAR##############################

    # if not user.is_verified:
    #     raise HTTPException(
    #         status_code=status.HTTP_401_UNAUTHORIZED, detail="El mail no se ha verificado"
    #     )

    ##############################################################################################################
    
    token = create_access_token(sub=str(user.id), role=role)
    return {"access_token": token, "token_type": "bearer"}


@router.get(
    "/me",
    summary="Get current user",
    response_model=Union[TouristWithRoleOut, EstablishmentWithRoleOut],
)
async def read_users_me(
    token: HTTPAuthorizationCredentials = Depends(bearer_scheme),
    current_user: Union[Tourist, Establishment] = Depends(get_current_user),
):
    # Extract role from token
    _, role = get_subject_and_role(token.credentials)
    
    # Return user with role field
    if isinstance(current_user, Tourist):
        data = {**current_user.__dict__, "role": role}
        return TouristWithRoleOut(**data)
    else:  # Establishment
        data = {**current_user.__dict__, "role": role}
        return EstablishmentWithRoleOut(**data)

@router.put(
    "/me",
    response_model=EstablishmentOut,
)
async def update_me(
    payload: Dict[str, Any],
    current_establishment: Establishment = Depends(get_current_establishment),
    db: AsyncSession = Depends(get_session),
):
    """
    Update the authenticated establishment's data.
    """
    try:
        valid = EstablishmentAttributes(**payload)
    except ValidationError:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Datos inválidos",
        )

    result = await db.execute(
        select(Establishment).where(Establishment.id == current_establishment.id)
    )
    establishment = result.scalar_one_or_none()

    if not establishment:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Establecimiento no encontrado",
        )

    update_data = valid.model_dump(exclude_unset=True)
    for field, value in update_data.items():
        if value is not None:
            setattr(establishment, field, value)

    await db.commit()
    await db.refresh(establishment)
    return establishment


@router.post("/verify/email")
async def verify_email(email: str, code: str, db: AsyncSession = Depends(get_session)):
    # Buscamos primero en Tourist
    result = await db.execute(select(Tourist).where(Tourist.email.ilike(email)))
    user = result.scalar_one_or_none()

    # Si no hay turista, buscamos en Establishment
    if not user:
        result = await db.execute(select(Establishment).where(Establishment.email.ilike(email)))
        user = result.scalar_one_or_none()
    
    if not user:
        raise HTTPException(status_code=404, detail="Email no registrado")

    if user.is_verified:
        raise HTTPException(status_code=400, detail="Cuenta ya verificada")

    if user.verification_code.upper() != code.upper():
        raise HTTPException(status_code=400, detail="Código incorrecto")

    if user.code_expiration < datetime.now(timezone.utc).replace(tzinfo=None):
        raise HTTPException(status_code=400, detail="Código expirado")

    # Verificamos
    user.is_verified = True
    user.verification_code = None
    user.code_expiration = None

    db.add(user)
    await db.commit()
    await db.refresh(user)

    return {"message": "Cuenta verificada correctamente"}


@router.post("/verify/resend")
async def resend_verification_code(email: str, db: AsyncSession = Depends(get_session)):
    """
    Reenvía el código de verificación al email especificado.
    El email debe estar registrado y no verificado.
    """
    # Buscamos primero en Tourist
    result = await db.execute(select(Tourist).where(Tourist.email.ilike(email)))
    user = result.scalar_one_or_none()

    # Si no hay turista, buscamos en Establishment
    if not user:
        result = await db.execute(select(Establishment).where(Establishment.email.ilike(email)))
        user = result.scalar_one_or_none()
    
    if not user:
        raise HTTPException(status_code=404, detail="Email no registrado")

    if user.is_verified:
        raise HTTPException(status_code=400, detail="Cuenta ya verificada")

    # Generar nuevo código de verificación y actualizar expiración
    new_code = generate_verification_code()
    new_expiration = (datetime.now(timezone.utc) + timedelta(minutes=5)).replace(tzinfo=None)

    user.verification_code = new_code
    user.code_expiration = new_expiration

    db.add(user)
    await db.commit()
    await db.refresh(user)

    # Enviar email con el nuevo código
    await send_email(
        to_email=user.email,
        subject="Nuevo código de verificación",
        body=f"Tu nuevo código de verificación es: {new_code}"
    )

    return {"message": "Código de verificación reenviado correctamente"}