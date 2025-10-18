from datetime import datetime, timedelta
from typing import Any, Dict, Optional

import jwt
from passlib.context import CryptContext

from vibetrip_backend.core.config import settings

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
    role: 'tourist' | 'establishment'
    extra: claims adicionales
    """
    now = datetime.utcnow()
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


def decode_token(token: str) -> Dict[str, Any]:
    """
    Lanza jwt.ExpiredSignatureError o jwt.InvalidTokenError si no es válido.
    """
    return jwt.decode(token, settings.JWT_SECRET, algorithms=[settings.JWT_ALG])


def get_subject_and_role(token: str) -> tuple[str, Optional[str]]:
    """
    Devuelve (sub, role) o lanza excepción de PyJWT si es inválido.
    """
    data = decode_token(token)
    sub = str(data.get("sub"))
    role = data.get("role")
    return sub, role
