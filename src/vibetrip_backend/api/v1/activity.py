from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

import vibetrip_backend.core.security as security
from vibetrip_backend.core.activity_types import ActivityType
from vibetrip_backend.db.session import get_session
from vibetrip_backend.models import Establishment
from vibetrip_backend.models.activity import Activity, ActivityType
from vibetrip_backend.schemas.activity import (
    ActivityAttributes,
    ActivityIn,
    ActivityOut,
)

router = APIRouter()


@router.get("/", response_model=List[ActivityOut])
async def list_activities(
    skip: int = Query(default=0, ge=0),
    limit: int = Query(default=20, ge=1, le=100),
    db: AsyncSession = Depends(get_session),
    search: Optional[str] = Query(None, description="Buscar actividades por nombre (búsqueda parcial)"),
    tipo: Optional[str] = Query(None, description="Filtrar por tipo de actividad"),
    min_precio: Optional[float] = Query(None, description="Precio mínimo"),
    max_precio: Optional[float] = Query(None, description="Precio máximo"),
    min_calificacion: Optional[float] = Query(None,ge=0,le=5,description="Calificacion mínima"),
    max_calificacion: Optional[float] = Query(None, ge=0,le=5 ,description="Calificacion máxima")
):
    query = select(Activity).offset(skip).limit(limit)
    
    # Apply search filter if provided
    if search:
        # Escape special SQL wildcard characters to prevent unintended pattern matching
        # Replace '%' and '_' with escaped versions
        escaped_search = search.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")
        # Use case-insensitive partial match with escape character
        search_pattern = f"%{escaped_search}%"
        query = query.where(Activity.titulo.ilike(search_pattern, escape="\\"))

    # Validar que el tipo sea correcto
    if tipo:
        valid_types = {activity_type.value for activity_type in ActivityType}
        if tipo not in valid_types:
            raise HTTPException(
                status_code=400,
                detail=f"Tipo inválido. Debe ser uno de: {', '.join(valid_types)}"
            )
        query = query.where(Activity.tipo == tipo)

    if min_precio is not None:
        query = query.where(Activity.precio >= min_precio)
    if max_precio is not None:
        query = query.where(Activity.precio <= max_precio)

    if min_calificacion is not None:
        query = query.where(Activity.calificacion >= min_calificacion)
    if max_calificacion is not None:
        query = query.where(Activity.calificacion <= max_calificacion)

    q = await db.execute(query)
    activities = q.scalars().all()
    return [
        {
            "id": a.id,
            "titulo": a.titulo,
            "descripcion": a.descripcion,
            "tipo": a.tipo,
            "precio": a.precio,
            "telefono": a.telefono,
            "email": a.email,
            "calificacion": a.calificacion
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
        "telefono": activity.telefono,
        "email": activity.email,
        "calificacion": activity.calificacion,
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
