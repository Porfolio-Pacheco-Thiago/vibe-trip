from typing import Union

from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.security import OAuth2PasswordRequestForm, HTTPAuthorizationCredentials
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from vibetrip_backend.core.security import get_current_user, get_subject_and_role, bearer_scheme
from vibetrip_backend.core.roles import ROLES
from vibetrip_backend.core.security import create_access_token, verify_password
from vibetrip_backend.db.session import get_session
from vibetrip_backend.models.establishment import Establishment
from vibetrip_backend.models.tourist import Tourist
from vibetrip_backend.schemas.auth import (
    EstablishmentWithRoleOut,
    TokenResponse,
    TouristWithRoleOut,
)

router = APIRouter()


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
        return TouristWithRoleOut(
            id=current_user.id,
            email=current_user.email,
            role=role
        )
    else:  # Establishment
        return EstablishmentWithRoleOut(
            id=current_user.id,
            email=current_user.email,
            contact_phone=current_user.contact_phone,
            contact_email=current_user.contact_email,
            name=current_user.name,
            role=role
        )
