from datetime import datetime, timedelta, timezone
from typing import Any, Dict, Optional, Union

import jwt
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials
from passlib.context import CryptContext
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.future import select

from vibetrip_backend.core.config import settings
from vibetrip_backend.db.session import get_session
from vibetrip_backend.models.admin import Admin
from vibetrip_backend.models.owner import Owner
from vibetrip_backend.models.tourist import Tourist

_pwd_context = CryptContext(schemes=["pbkdf2_sha256"], deprecated="auto")


def hash_password(plain_password: str) -> str:
    return _pwd_context.hash(plain_password)


def verify_password(plain_password: str, password_hash: str) -> bool:
    return _pwd_context.verify(plain_password, password_hash)


def create_access_token(
    sub: str, role: Optional[str] = None, extra: Optional[Dict[str, Any]] = None
) -> str:
    """
    sub: id del sujeto (string)
    role: 'tourist' | 'owner'
    extra: claims adicionales
    """
    now = datetime.now(timezone.utc)
    payload: Dict[str, Any] = {
        "sub": sub,
        "exp": now + timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES),
        "iat": now,
    }
    if role:
        payload["role"] = role
    if extra:
        payload.update(extra)
    return jwt.encode(payload, settings.JWT_SECRET, algorithm=settings.JWT_ALG)


from fastapi.security import HTTPBearer
from sqlalchemy import select


# Use auto_error=False to handle missing token ourselves and return 401 instead of 403
bearer_scheme = HTTPBearer(auto_error=False)


def decode_access_token(token: str) -> dict:
    try:
        return jwt.decode(token, settings.JWT_SECRET, algorithms=[settings.JWT_ALG])
    except jwt.ExpiredSignatureError:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED, detail="Token expirado"
        )
    except jwt.InvalidTokenError:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED, detail="Token inválido"
        )


def decode_token(token: str) -> Dict[str, Any]:
    """
    Lanza jwt.ExpiredSignatureError o jwt.InvalidTokenError si no es válido.
    """
    return jwt.decode(token, settings.JWT_SECRET, algorithms=[settings.JWT_ALG])


def get_subject_and_role(token: str) -> tuple[str, Optional[str]]:
    """
    Devuelve (sub, role) o lanza excepción de PyJWT si es inválido.
    """
    try:
        data = decode_token(token)
        sub = str(data.get("sub"))
        role = data.get("role")
        return sub, role
    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=401, detail="Token expirado.")
    except jwt.InvalidTokenError:
        raise HTTPException(status_code=401, detail="Token inválido.")


# Powerful authentication + authorization function
async def _get_current_user(
    token: HTTPAuthorizationCredentials = Depends(bearer_scheme),
    required_role: str = None,
) -> Tourist | Owner | Admin:
    """
    Get current user from token, optionally checking for specific role.

    Args:
        token: JWT token from Authorization header
        required_role: If provided, user must have this role (admin can bypass)

    Returns:
        Tourist, Owner, or Admin object based on token role
    """
    if not token or not token.credentials:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Token no proporcionado",
            headers={"WWW-Authenticate": "Bearer"},
        )

    sub, role = get_subject_and_role(token.credentials)

    # Validate that role exists and is valid
    if not role:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Token no contiene rol de usuario.",
        )

    # Admin can bypass role requirements (except for tourist role - admin only has GET access)
    if required_role and role != required_role and role != "admin":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=f"Usuario no autorizado. Se requiere rol: {required_role}",
        )

    if role == "tourist":
        return Tourist(id=int(sub))
    elif role == "owner":
        return Owner(id=int(sub))
    elif role == "admin":
        return Admin(id=int(sub))
    else:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=f"Rol de usuario no válido: {role}. Roles válidos: tourist, owner, admin",
        )


# Convenience functions for specific roles
async def get_current_tourist(
    token: HTTPAuthorizationCredentials = Depends(bearer_scheme),
) -> Tourist:
    """Get current user, ensuring they are a tourist (admin cannot bypass)."""
    if not token or not token.credentials:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Token no proporcionado",
            headers={"WWW-Authenticate": "Bearer"},
        )
    
    sub, role = get_subject_and_role(token.credentials)
    if role != "tourist":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Usuario no autorizado. Se requiere rol: tourist",
        )
    return Tourist(id=int(sub))


# Optional authentication
bearer_scheme_optional = HTTPBearer(auto_error=False)


async def get_current_tourist_optional(
    token: Optional[HTTPAuthorizationCredentials] = Depends(bearer_scheme_optional),
) -> Optional[Tourist]:
    """Get current tourist if authenticated, otherwise return None."""
    if not token or not token.credentials:
        return None
    
    try:
        sub, role = get_subject_and_role(token.credentials)
        if role == "tourist":
            return Tourist(id=int(sub))
        return None
    except HTTPException:
        return None


async def get_current_owner(
    token: HTTPAuthorizationCredentials = Depends(bearer_scheme),
) -> Owner:
    """Get current user, ensuring they are an owner (admin can bypass)."""
    user = await _get_current_user(token, required_role="owner")
    if isinstance(user, Admin):
        # Admin can act as owner - return a placeholder Owner with admin's id
        return Owner(id=user.id)
    return user


# General purpose function for endpoints that need to validate roles locally
async def get_current_user(
    token: HTTPAuthorizationCredentials = Depends(bearer_scheme),
    db: AsyncSession = Depends(get_session),
) -> Union[Tourist, Owner, Admin]:
    """
    Get current user from token. Returns Tourist, Owner or Admin based on token role.

    Args:
        token: JWT token from Authorization header
        db: Database session

    Returns:
        Tourist, Owner or Admin object based on token role
    """
    if token is None or not token.credentials:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Credenciales no provistas",
            headers={"WWW-Authenticate": "Bearer"},
        )

    payload = decode_access_token(token.credentials)

    sub = payload.get("sub")
    role = payload.get("role")

    if sub is None or role not in ("tourist", "owner", "admin"):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED, detail="Token inválido"
        )

    try:
        user_id = int(sub)
    except (ValueError, TypeError):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED, detail="Token inválido"
        )

    user: Optional[Union[Tourist, Owner, Admin]] = None

    # Selecciona la tabla según el role
    if role == "tourist":
        q = await db.execute(select(Tourist).where(Tourist.id == user_id))
        user = q.scalar_one_or_none()
    elif role == "owner":
        q = await db.execute(select(Owner).where(Owner.id == user_id))
        user = q.scalar_one_or_none()
    elif role == "admin":
        q = await db.execute(select(Admin).where(Admin.id == user_id))
        user = q.scalar_one_or_none()

    if user is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED, detail="Usuario no encontrado"
        )

    return user


async def get_current_admin(
    token: HTTPAuthorizationCredentials = Depends(bearer_scheme),
) -> Admin:
    """Get current user, ensuring they are an admin."""
    if not token or not token.credentials:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Token no proporcionado",
            headers={"WWW-Authenticate": "Bearer"},
        )
    
    sub, role = get_subject_and_role(token.credentials)
    if role != "admin":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Usuario no autorizado. Se requiere rol: admin",
        )
    return Admin(id=int(sub))
