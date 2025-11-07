import random
import re
import string
from datetime import datetime, timedelta, timezone
from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import delete, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.future import select

import vibetrip_backend.core.security as security
from vibetrip_backend.core.mailer import create_verification_email_html, send_email
from vibetrip_backend.core.security import get_current_establishment, hash_password
from vibetrip_backend.db.session import get_session
from vibetrip_backend.models.owner import Owner
from vibetrip_backend.schemas.owner import OwnerAttributes, OwnerCreate, OwnerOut

router = APIRouter()


async def delete_expired_owners(db: AsyncSession):
    """
    Deletes unverified owners whose verification code already expired.
    """
    try:
        now = datetime.now(timezone.utc).replace(tzinfo=None)

        result = await db.execute(
            select(Owner)
            .where(Owner.code_expiration <= now)
            .where(Owner.is_verified is False)
        )
        expired_owners = result.scalars().all()
        await db.delete(expired_owners)
        await db.commit()
    except Exception as _e:
        await db.rollback()


def generate_verification_code(length: int = 6) -> str:
    return "".join(random.choices(string.ascii_uppercase + string.digits, k=length))


def _validate_password(password: string):
    if len(password) < 8:
        raise HTTPException(
            status_code=422, detail="La contraseña debe tener al menos 8 caracteres"
        )
    if len(password) > 255:
        raise HTTPException(
            status_code=422, detail="La contraseña no debe exceder los 255 caracteres"
        )
    if not re.search(r"[0-9]", password):
        raise HTTPException(
            status_code=422, detail="La contraseña debe contener al menos un número"
        )
    if not re.search(r'[!@#$%^&*()_+\-=\[\]{};:\'",.<>?/\\|`~]', password):
        raise HTTPException(
            status_code=422,
            detail="La contraseña debe contener al menos un carácter especial",
        )


@router.post(
    "",
    response_model=OwnerOut,
    status_code=status.HTTP_201_CREATED,
    summary="Create owner account",
)
async def create_owner(
    data: OwnerCreate,
    db: AsyncSession = Depends(get_session),
):
    await delete_expired_owners(db)
    result = await db.execute(select(Owner).where(Owner.email.ilike(data.email)))
    existing = result.scalar_one_or_none()
    if existing:
        raise HTTPException(status_code=409, detail="Email ya registrado")

    try:
        _validate_password(data.password)
    except HTTPException as e:
        raise e

    code = generate_verification_code()
    expiration = (datetime.now(timezone.utc) + timedelta(minutes=5)).replace(
        tzinfo=None
    )

    obj = Owner(
        email=data.email,
        hashed_password=hash_password(data.password),
        name=data.name,
        verification_code=code,
        code_expiration=expiration,
        is_verified=False,
    )
    db.add(obj)
    await db.commit()
    await db.refresh(obj)

    await send_email(
        to_email=obj.email,
        subject="Verifica tu cuenta - Vibetrip",
        body=f"Tu código de verificación es: {code}",
        html=create_verification_email_html(code),
    )

    return obj
