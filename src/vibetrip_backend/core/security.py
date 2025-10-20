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

from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from vibetrip_backend.db.session import get_session


bearer_scheme = HTTPBearer()

def decode_access_token(token: str) -> dict:
    try:
        return jwt.decode(token, settings.JWT_SECRET, algorithms=[settings.JWT_ALG])
    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Token expirado")
    except jwt.InvalidTokenError:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Token inválido")

from typing import Union, Optional
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.future import select

from vibetrip_backend.db.session import get_session
from vibetrip_backend.models.tourist import Tourist
from vibetrip_backend.models.establishment import Establishment
from vibetrip_backend.core.security import decode_access_token
from vibetrip_backend.core.security import bearer_scheme


async def get_current_user(token: HTTPAuthorizationCredentials = Depends(bearer_scheme),
    db: AsyncSession = Depends(get_session)) -> Union[Tourist, Establishment]:
    
    if token is None or not token.credentials:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Credenciales no provistas",
            headers={"WWW-Authenticate": "Bearer"}
        )

    payload = decode_access_token(token.credentials)

    sub = payload.get("sub")
    role = payload.get("role")

    if sub is None or role not in ("tourist", "establishment"):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Token inválido")

    try:
        user_id = int(sub)
    except (ValueError, TypeError):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Token inválido")

    user: Optional[Union[Tourist, Establishment]] = None

    # Selecciona la tabla según el role
    if role == "tourist":
        q = await db.execute(select(Tourist).where(Tourist.id == user_id))
        user = q.scalar_one_or_none()
    elif role == "establishment":
        q = await db.execute(select(Establishment).where(Establishment.id == user_id))
        user = q.scalar_one_or_none()

    if user is None:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Usuario no encontrado")

    return user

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