from typing import List, Optional
import math

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import select, and_, false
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


def haversine_distance(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    """Calculate the great circle distance between two points on earth in kilometers."""
    # Convert decimal degrees to radians
    lat1_rad, lon1_rad, lat2_rad, lon2_rad = map(math.radians, [lat1, lon1, lat2, lon2])
    
    # Haversine formula
    dlat = lat2_rad - lat1_rad
    dlon = lon2_rad - lon1_rad
    a = math.sin(dlat / 2) ** 2 + math.cos(lat1_rad) * math.cos(lat2_rad) * math.sin(dlon / 2) ** 2
    c = 2 * math.asin(math.sqrt(a))
    
    # Radius of earth in kilometers
    r = 6371
    
    return c * r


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
    max_calificacion: Optional[float] = Query(None, ge=0,le=5 ,description="Calificacion máxima"),
    # Bounding box filter parameters
    min_lat: Optional[float] = Query(None, ge=-90, le=90, description="Latitud mínima para filtro de bounding box"),
    max_lat: Optional[float] = Query(None, ge=-90, le=90, description="Latitud máxima para filtro de bounding box"),
    min_lng: Optional[float] = Query(None, ge=-180, le=180, description="Longitud mínima para filtro de bounding box"),
    max_lng: Optional[float] = Query(None, ge=-180, le=180, description="Longitud máxima para filtro de bounding box"),
    # Radius filter parameters
    lat: Optional[float] = Query(None, ge=-90, le=90, description="Latitud del centro para filtro de radio"),
    lng: Optional[float] = Query(None, ge=-180, le=180, description="Longitud del centro para filtro de radio"),
    radius: Optional[float] = Query(None, ge=0, description="Radio en kilómetros (por defecto 5)")
):
    # Check if both location filter types are provided (not allowed)
    has_bbox = any([min_lat is not None, max_lat is not None, min_lng is not None, max_lng is not None])
    has_radius = lat is not None or lng is not None
    
    # Set default radius if not provided but lat/lng are
    if has_radius and radius is None:
        radius = 5
    
    if has_bbox and has_radius:
        raise HTTPException(
            status_code=400,
            detail="No se pueden aplicar ambos filtros de ubicación al mismo tiempo (bounding box y radio)"
        )
    
    # Validate bounding box parameters
    if has_bbox:
        if not all([min_lat is not None, max_lat is not None, min_lng is not None, max_lng is not None]):
            raise HTTPException(
                status_code=400,
                detail="Para usar el filtro de bounding box, debe proporcionar min_lat, max_lat, min_lng y max_lng"
            )
        if min_lat > max_lat:
            raise HTTPException(
                status_code=400,
                detail="min_lat debe ser menor o igual que max_lat"
            )
        if min_lng > max_lng:
            raise HTTPException(
                status_code=400,
                detail="min_lng debe ser menor o igual que max_lng"
            )
    
    # Validate radius filter parameters
    if has_radius:
        if lat is None or lng is None:
            raise HTTPException(
                status_code=400,
                detail="Para usar el filtro de radio, debe proporcionar lat y lng"
            )
    
    # Start building the query
    # If location filter is provided, first filter establishments then get their activities
    if has_bbox or has_radius:
        # Apply location filter on establishments first
        establishment_query = select(Establishment.id)
        
        if has_bbox:
            # Bounding box filter using BETWEEN
            establishment_query = establishment_query.where(
                and_(
                    Establishment.latitude.between(min_lat, max_lat),
                    Establishment.longitude.between(min_lng, max_lng)
                )
            )
        elif has_radius:
            # For radius filter, we'll fetch all establishments with coordinates
            # and filter them in Python using Haversine formula
            # This works with both SQLite and PostgreSQL
            establishment_query = select(Establishment).where(
                and_(
                    Establishment.latitude.isnot(None),
                    Establishment.longitude.isnot(None)
                )
            )
        
        # Execute the establishment query
        result = await db.execute(establishment_query)
        
        if has_radius:
            # For radius filter, filter establishments in Python
            establishments = result.scalars().all()
            establishment_ids = [
                est.id for est in establishments
                if haversine_distance(lat, lng, est.latitude, est.longitude) <= radius
            ]
        else:
            # For bounding box, just extract IDs
            establishment_ids = [row[0] for row in result.all()]
        
        # Now query activities that belong to these establishments
        if establishment_ids:
            query = select(Activity).where(Activity.establishment_id.in_(establishment_ids))
        else:
            # No establishments match, return empty result
            query = select(Activity).where(false())
    else:
        # No location filter, start with all activities
        query = select(Activity)
    
    # Apply other filters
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

    # Apply pagination
    query = query.offset(skip).limit(limit)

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
            "establishment_id": a.establishment_id,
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
        "establishment_id": activity.establishment_id,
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
