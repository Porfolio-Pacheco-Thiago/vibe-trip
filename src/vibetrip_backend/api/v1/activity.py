from typing import List

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from vibetrip_backend.schemas.activity import ActivityOut, ActivityIn
from sqlalchemy.exc import IntegrityError
from vibetrip_backend.db.session import get_session
from vibetrip_backend.models.activity import Activity
from vibetrip_backend.models import Tourist, Establishment
import vibetrip_backend.core.security as security

router = APIRouter()


@router.get("/", response_model=List[ActivityOut])
async def list_activities(
    db: AsyncSession = Depends(get_session),
):
    q = await db.execute(select(Activity))
    activities = q.scalars().all()
    if not activities:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Activity no encontrada"
        )
    return [
        {"id": a.id, "titulo": a.titulo, "descripcion": a.descripcion, "ubicacion": a.ubicacion, "precio": a.precio}
        for a in activities
    ]


@router.get("/{activity_id}", response_model=ActivityOut)
async def get_activity(
    activity_id: int,
    db: AsyncSession = Depends(get_session),
):

    q = await db.execute(select(Activity).where(Activity.id == activity_id))
    activity = q.scalar_one_or_none()
    if not activity:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Activity no encontrada"
        )
    return {"id": activity.id, "titulo": activity.titulo, "descripcion": activity.descripcion, 
            "ubicacion": activity.ubicacion, "precio": activity.precio}


@router.post("/", response_model=ActivityOut, status_code=status.HTTP_201_CREATED)
async def create_activity(
    payload: ActivityIn,
    current_user: Establishment = Depends(security.get_current_user),
    db: AsyncSession = Depends(get_session),
):
    if not isinstance(current_user, Establishment):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Solo los establecimientos pueden crear actividades."
    )
    # Crear la actividad
    activity = Activity(
        titulo=payload.titulo,
        descripcion=payload.descripcion,
        ubicacion=payload.ubicacion,
        precio=payload.precio
    )

    db.add(activity)
    try:
        await db.commit()
        await db.refresh(activity)
    except IntegrityError:
        await db.rollback()
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Ya existe una actividad con ese título."
        )
    except Exception:
        await db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Error inesperado al crear la actividad."
        )

    return activity
