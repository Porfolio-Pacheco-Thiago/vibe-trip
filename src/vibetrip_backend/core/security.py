from datetime import datetime, timedelta
from typing import Any, Dict, Optional

from fastapi import Depends, HTTPException, status
import jwt
from passlib.context import CryptContext
from fastapi.security import OAuth2PasswordBearer

from vibetrip_backend.core.config import settings
from vibetrip_backend.core.roles import ROLES, is_valid_role
from vibetrip_backend.models.establishment import Establishment
from vibetrip_backend.models.tourist import Tourist

_pwd_context = CryptContext(schemes=["pbkdf2_sha256"], deprecated="auto")
oauth2_scheme = OAuth2PasswordBearer(tokenUrl=f"{settings.API_PREFIX}/auth/token")


def hash_password(plain_password: str) -> str:
    return _pwd_context.hash(plain_password)


def verify_password(plain_password: str, password_hash: str) -> bool:
    return _pwd_context.verify(plain_password, password_hash)


def create_access_token(
    sub: str, role: str, extra: Optional[Dict[str, Any]] = None
) -> str:
    """
    sub: id del sujeto (string)
    role: UserRole enum value (REQUIRED) - use ROLES.TOURIST or ROLES.ESTABLISHMENT
    extra: claims adicionales
    """
    if not is_valid_role(role):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Rol inválido: {role}. Roles válidos: {', '.join(ROLES)}"
        )
    
    now = datetime.utcnow()
    payload: Dict[str, Any] = {
        "sub": sub,
        "role": role,  # Always include role
        "exp": now + timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES),
        "iat": now,
    }
    if extra:
        payload.update(extra)
    return jwt.encode(payload, settings.JWT_SECRET, algorithm=settings.JWT_ALG)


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
        raise HTTPException(
            status_code=401, 
            detail="Token expirado."
        )
    except jwt.InvalidTokenError:
        raise HTTPException(
            status_code=401, 
            detail="Token inválido."
        )

# Powerful authentication + authorization function
async def get_current_user(
    token: str = Depends(oauth2_scheme),
    required_role: str = None
) -> Tourist | Establishment:
    """
    Get current user from token, optionally checking for specific role.
    
    Args:
        token: JWT token from Authorization header
        required_role: If provided, user must have this role
    
    Returns:
        Tourist or Establishment object based on token role
    """
    sub, role = get_subject_and_role(token)
    
    # Validate that role exists and is valid
    if not role:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN, 
            detail="Token no contiene rol de usuario."
        )
    
    if required_role and role != required_role:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN, 
            detail=f"Usuario no autorizado. Se requiere rol: {required_role}"
        )
    
    if role == ROLES.TOURIST:
        return Tourist(id=int(sub))
    elif role == ROLES.ESTABLISHMENT:
        return Establishment(id=int(sub))
    else:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN, 
            detail=f"Rol de usuario no válido: {role}. Roles válidos: {', '.join(ROLES)}"
        )

# Convenience functions for specific roles
async def get_current_tourist(
    token: str = Depends(oauth2_scheme)
) -> Tourist:
    """Get current user, ensuring they are a tourist."""
    user = await get_current_user(token, required_role=ROLES.TOURIST)
    return user

async def get_current_establishment(
    token: str = Depends(oauth2_scheme)
) -> Establishment:
    """Get current user, ensuring they are an establishment."""
    user = await get_current_user(token, required_role=ROLES.ESTABLISHMENT)
    return user