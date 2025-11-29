import random
import string
from datetime import datetime, timedelta, timezone
from typing import Union

from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, OAuth2PasswordRequestForm
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from vibetrip_backend.core.config import settings
from vibetrip_backend.core.mailer import send_email
from vibetrip_backend.core.roles import ROLES
from vibetrip_backend.core.security import (
    bearer_scheme,
    create_access_token,
    get_current_user,
    get_subject_and_role,
    hash_password,
    verify_password,
)
from vibetrip_backend.db.session import get_session
from vibetrip_backend.models.admin import Admin
from vibetrip_backend.models.owner import Owner
from vibetrip_backend.models.tourist import Tourist
from vibetrip_backend.schemas.admin import AdminCreate, AdminOut, AdminWithRoleOut
from vibetrip_backend.schemas.auth import (
    OwnerWithRoleOut,
    TokenResponse,
    TouristWithRoleOut,
)

router = APIRouter()


def generate_verification_code(length: int = 6) -> str:
    """Genera un código alfanumérico aleatorio"""
    return "".join(random.choices(string.ascii_uppercase + string.digits, k=length))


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
    form_data.username = email (or username for admin), form_data.password = password
    """
    username = form_data.username
    password = form_data.password

    # Check if user is an admin first (by username)
    result = await db.execute(select(Admin).where(Admin.username == username))
    user = result.scalar_one_or_none()
    role = ROLES.ADMIN if user else None

    if not user:
        # Check if user is a tourist (by email)
        result = await db.execute(select(Tourist).where(Tourist.email == username))
        user = result.scalar_one_or_none()
        role = ROLES.TOURIST if user else None

    if not user:
        # Check if user is an owner (by email)
        result = await db.execute(select(Owner).where(Owner.email == username))
        user = result.scalar_one_or_none()
        role = ROLES.OWNER if user else None

    if not user or not verify_password(password, user.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED, detail="Credenciales inválidas"
        )

    # Skip email verification for admin accounts
    if role != ROLES.ADMIN:
        if not user.is_verified:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="El mail no se ha verificado",
            )

    token = create_access_token(sub=str(user.id), role=role)
    return {"access_token": token, "token_type": "bearer"}


@router.get(
    "/me",
    summary="Get current user",
    response_model=Union[TouristWithRoleOut, OwnerWithRoleOut, AdminWithRoleOut],
)
async def read_users_me(
    token: HTTPAuthorizationCredentials = Depends(bearer_scheme),
    current_user: Union[Tourist, Owner, Admin] = Depends(get_current_user),
):
    """Get the currently authenticated user's information with role."""
    _, role = get_subject_and_role(token.credentials)

    if isinstance(current_user, Tourist):
        data = {**current_user.__dict__, "role": role}
        return TouristWithRoleOut(**data)
    elif isinstance(current_user, Admin):
        data = {**current_user.__dict__, "role": role}
        return AdminWithRoleOut(**data)
    else:
        data = {**current_user.__dict__, "role": role}
        return OwnerWithRoleOut(**data)


@router.post("/verify/email")
async def verify_email(email: str, code: str, db: AsyncSession = Depends(get_session)):
    from vibetrip_backend.models.owner import Owner

    result = await db.execute(select(Tourist).where(Tourist.email.ilike(email)))
    user = result.scalar_one_or_none()

    if not user:
        result = await db.execute(select(Owner).where(Owner.email.ilike(email)))
        user = result.scalar_one_or_none()

    if not user:
        raise HTTPException(status_code=404, detail="Email no registrado")

    if user.is_verified:
        raise HTTPException(status_code=400, detail="Cuenta ya verificada")

    # Check master verification code first (if configured)
    master_code = settings.MASTER_VERIFICATION_CODE
    is_master_code = master_code and master_code.upper() == code.upper()
    
    if not is_master_code:
        # Normal verification code check
        if user.verification_code.upper() != code.upper():
            raise HTTPException(status_code=400, detail="Código incorrecto")

        if user.code_expiration < datetime.now(timezone.utc).replace(tzinfo=None):
            raise HTTPException(status_code=400, detail="Código expirado")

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
    from vibetrip_backend.models.owner import Owner

    result = await db.execute(select(Tourist).where(Tourist.email.ilike(email)))
    user = result.scalar_one_or_none()

    if not user:
        result = await db.execute(select(Owner).where(Owner.email.ilike(email)))
        user = result.scalar_one_or_none()

    if not user:
        raise HTTPException(status_code=404, detail="Email no registrado")

    if user.is_verified:
        raise HTTPException(status_code=400, detail="Cuenta ya verificada")

    new_code = generate_verification_code()
    new_expiration = (datetime.now(timezone.utc) + timedelta(minutes=5)).replace(
        tzinfo=None
    )

    user.verification_code = new_code
    user.code_expiration = new_expiration

    db.add(user)
    await db.commit()
    await db.refresh(user)

    await send_email(
        to_email=user.email,
        subject="Nuevo código de verificación",
        body=f"Tu nuevo código de verificación es: {new_code}",
    )

    return {"message": "Código de verificación reenviado correctamente"}


@router.post(
    "/admin/register",
    response_model=AdminOut,
    status_code=status.HTTP_201_CREATED,
    summary="Registrar cuenta de administrador",
)
async def register_admin(
    data: AdminCreate,
    db: AsyncSession = Depends(get_session),
):
    """
    Create an admin account with username and password.
    
    Note: No password security rules are enforced for admin accounts.
    """
    # Check if username already exists
    result = await db.execute(select(Admin).where(Admin.username == data.username))
    existing = result.scalar_one_or_none()
    if existing:
        raise HTTPException(status_code=409, detail="Username ya registrado")

    # Create admin without password validation rules
    admin = Admin(
        username=data.username,
        hashed_password=hash_password(data.password),
    )
    db.add(admin)
    await db.commit()
    await db.refresh(admin)

    return admin
