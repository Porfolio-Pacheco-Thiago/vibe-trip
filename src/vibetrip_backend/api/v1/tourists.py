from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from vibetrip_backend.core.security import hash_password
from vibetrip_backend.db.session import get_session
from vibetrip_backend.models.tourist import Tourist
from vibetrip_backend.schemas.tourist import TouristCreate, TouristOut

router = APIRouter()


@router.post(
    "",
    response_model=TouristOut,
    status_code=status.HTTP_201_CREATED,
    summary="Crear turista",
)
async def create_tourist(
    data: TouristCreate,
    db: AsyncSession = Depends(get_session),
):
    result = await db.execute(select(Tourist).where(Tourist.email.ilike(data.email)))
    existing = result.scalar_one_or_none()
    if existing:
        raise HTTPException(status_code=409, detail="Email ya registrado")

    obj = Tourist(
        email=data.email,
        hashed_password=hash_password(data.password),
    )
    db.add(obj)
    await db.commit()
    await db.refresh(obj)
    return obj
