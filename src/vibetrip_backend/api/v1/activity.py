from typing import List

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

import vibetrip_backend.core.security as security
from vibetrip_backend.db.session import get_session
from vibetrip_backend.models import Establishment
from vibetrip_backend.models.activity import Activity
from vibetrip_backend.schemas.activity import (
    ActivityAttributes,
    ActivityIn,
    ActivityOut,
)

router = APIRouter()


@router.get("/", response_model=List[ActivityOut])
async def list_activities(
    db: AsyncSession = Depends(get_session),
):
    q = await db.execute(select(Activity))
    activities = q.scalars().all()
    return [
        {
            "id": a.id,
            "titulo": a.titulo,
            "descripcion": a.descripcion,
            "tipo": a.tipo,
            "precio": a.precio,
            "ubicacion": a.ubicacion,
            "telefono": a.telefono,
            "email": a.email,
            "establishment_id": a.establishment_id,
        }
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
    return {
        "id": activity.id,
        "titulo": activity.titulo,
        "descripcion": activity.descripcion,
        "tipo": activity.tipo,
        "precio": activity.precio,
        "ubicacion": activity.ubicacion,
        "telefono": activity.telefono,
        "email": activity.email,
        "establishment_id": activity.establishment_id,
    }


@router.post("/", response_model=ActivityOut, status_code=status.HTTP_201_CREATED)
async def create_activity(
    payload: ActivityIn,
    current_user: Establishment = Depends(security.get_current_establishment),
    db: AsyncSession = Depends(get_session),
):

    # Crear la actividad con el establishment_id del usuario actual
    activity = Activity(
        titulo=payload.titulo,
        descripcion=payload.descripcion,
        tipo=payload.tipo,
        precio=payload.precio,
        ubicacion=payload.ubicacion,
        telefono=payload.telefono,
        email=payload.email,
        establishment_id=current_user.id,
    )

    db.add(activity)
    try:
        await db.commit()
        await db.refresh(activity)
    except IntegrityError:
        await db.rollback()
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Ya existe una actividad con ese título.",
        )
    except Exception:
        await db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Error inesperado al crear la actividad.",
        )

    return activity


@router.put("/{activity_id}", response_model=ActivityOut)
async def update_activity(
    activity_id: int,
    payload: ActivityAttributes,
    current_establishment: Establishment = Depends(security.get_current_establishment),
    db: AsyncSession = Depends(get_session),
):
    """Update an activity. Only the establishment that owns the activity can update it."""

    # Fetch the activity
    result = await db.execute(select(Activity).where(Activity.id == activity_id))
    activity = result.scalar_one_or_none()

    if not activity:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Actividad no encontrada",
        )

    # Check ownership - only the establishment that created the activity can update it
    if (
        activity.establishment_id is not None
        and activity.establishment_id != current_establishment.id
    ):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="No tienes permiso para actualizar esta actividad",
        )

    # Update fields that were provided
    update_data = payload.model_dump(exclude_unset=True)
    for field, value in update_data.items():
        setattr(activity, field, value)

    try:
        await db.commit()
        await db.refresh(activity)
    except IntegrityError:
        await db.rollback()
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Ya existe una actividad con ese título.",
        )
    except Exception:
        await db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Error inesperado al actualizar la actividad.",
        )

    return activity
