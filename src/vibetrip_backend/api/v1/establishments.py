import re
from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

import vibetrip_backend.core.security as security
from vibetrip_backend.core.security import get_current_establishment, hash_password
from vibetrip_backend.db.session import get_session
from vibetrip_backend.models.activity import Activity
from vibetrip_backend.models.establishment import Establishment
from vibetrip_backend.schemas.activity import EstablishmentActivityOut
from vibetrip_backend.schemas.establishment import (
    EstablishmentAttributes,
    EstablishmentCreate,
    EstablishmentOut,
    LocationUpdate,
)
import random
import string
from sqlalchemy import delete
from datetime import datetime, timedelta,timezone
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.future import select
from vibetrip_backend.core.security import hash_password
from vibetrip_backend.core.mailer import send_email 

router = APIRouter()

async def delete_expired_establishments(db: AsyncSession):
    """
    Borra establecimientos no verificados cuyo código de verificación ya expiró.
    Solo borra aquellos que no tienen actividades asociadas para evitar violación de foreign key.
    """
    try:
        now = datetime.now(timezone.utc).replace(tzinfo=None)

        # Solo borramos establecimientos NO verificados con código expirado
        result = await db.execute(
            select(Establishment)
            .where(Establishment.code_expiration <= now)
            .where(Establishment.is_verified == False)
        )
        expired_establishments = result.scalars().all()

        # Verificar cada uno antes de borrar
        for establishment in expired_establishments:
            # Verificar si tiene actividades asociadas
            activities_check = await db.execute(
                select(Activity).where(Activity.establishment_id == establishment.id)
            )
            has_activities = activities_check.first() is not None

            # Solo borrar si NO tiene actividades
            if not has_activities:
                await db.delete(establishment)

        await db.commit()
    except Exception as e:
        # No fallar el registro si la limpieza falla
        await db.rollback()
        # Log el error pero continuar (podríamos usar logging aquí)
        pass

def generate_verification_code(length: int = 6) -> str:
    """Genera un código alfanumérico aleatorio"""
    return ''.join(random.choices(string.ascii_uppercase + string.digits, k=length))


@router.post(
    "",
    response_model=EstablishmentOut,
    status_code=status.HTTP_201_CREATED,
    summary="Crear establecimiento",
)
async def create_establishment(
    data: EstablishmentCreate,
    db: AsyncSession = Depends(get_session),
):
    await delete_expired_establishments(db)
    # Validar email único
    result = await db.execute(select(Establishment).where(Establishment.email.ilike(data.email)))
    existing = result.scalar_one_or_none()
    if existing:
        raise HTTPException(status_code=409, detail="Email ya registrado")

    # Validar contraseña
    if len(data.password) < 8:
        raise HTTPException(status_code=422, detail="La contraseña debe tener al menos 8 caracteres")
    if len(data.password) > 255:
        raise HTTPException(status_code=422, detail="La contraseña no debe exceder los 255 caracteres")
    if not re.search(r"[0-9]", data.password):
        raise HTTPException(status_code=422, detail="La contraseña debe contener al menos un número")
    if not re.search(r'[!@#$%^&*()_+\-=\[\]{};:\'",.<>?/\\|`~]', data.password):
        raise HTTPException(status_code=422, detail="La contraseña debe contener al menos un carácter especial")

    # Crear código de verificación y expiración
    code = generate_verification_code()
    expiration = (datetime.now(timezone.utc) + timedelta(minutes=5)).replace(tzinfo=None)

    obj = Establishment(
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

    # Enviar email con código
    await send_email(
        to_email=obj.email,
        subject="Verifica tu cuenta",
        body=f"Tu código de verificación es: {code}"
    )

    return obj


@router.put("/{establishment_id}", response_model=EstablishmentAttributes)
async def update_establishment(
    establishment_id: int,
    payload: EstablishmentAttributes,
    current_establishment: Establishment = Depends(security.get_current_establishment),
    db: AsyncSession = Depends(get_session),
):
    if current_establishment.id != establishment_id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="No tienes permiso para actualizar este establecimiento",
        )

    result = await db.execute(
        select(Establishment).where(Establishment.id == establishment_id)
    )
    establishment = result.scalar_one_or_none()

    if not establishment:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Establecimiento no encontrado",
        )

    update_data = payload.model_dump(exclude_unset=True)
    for field, value in update_data.items():
        # Only update if the value is not None
        if value is not None:
            setattr(establishment, field, value)

    await db.commit()
    await db.refresh(establishment)
    return establishment


@router.put("/{establishment_id}/location", response_model=LocationUpdate)
async def update_establishment_location(
    establishment_id: int,
    payload: LocationUpdate,
    current_establishment: Establishment = Depends(security.get_current_establishment),
    db: AsyncSession = Depends(get_session),
):
    """Update establishment location from Google Places API data.

    Allows the establishment owner to define or update the location of their establishment
    including country, locality, place_id, postal_code, and additional information
    like floor, apartment, or geographic references.
    """
    if current_establishment.id != establishment_id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="No tienes permiso para actualizar este establecimiento",
        )

    # Get the establishment in the current session context
    result = await db.execute(
        select(Establishment).where(Establishment.id == establishment_id)
    )
    establishment = result.scalar_one_or_none()

    if not establishment:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Establecimiento no encontrado",
        )

    update_data = payload.model_dump(exclude_unset=True)
    for field, value in update_data.items():
        setattr(establishment, field, value)

    await db.commit()
    await db.refresh(establishment)
    return establishment


@router.get("/{establishment_id}/activities", response_model=List[EstablishmentActivityOut])
async def list_establishment_activities(
    establishment_id: int,
    db: AsyncSession = Depends(get_session),
):
    """List all activities created by a specific establishment.
    
    This endpoint is public and does not require authentication.
    Returns basic information for each activity: nombre (titulo), tipo, precio.
    
    Args:
        establishment_id: The ID of the establishment
        db: Database session
        
    Returns:
        List of activities created by the establishment
    """
    # Verify that the establishment exists
    result = await db.execute(
        select(Establishment).where(Establishment.id == establishment_id)
    )
    establishment = result.scalar_one_or_none()
    
    if not establishment:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Establecimiento no encontrado",
        )
    
    # Get all activities for this establishment
    q = await db.execute(
        select(Activity).where(Activity.establishment_id == establishment_id)
    )
    activities = q.scalars().all()
    
    return activities


@router.get("/{establishment_id}", response_model=EstablishmentOut)
async def get_establishment(
    establishment_id: int,
    fields: Optional[List[str]] = Query(None),
    db: AsyncSession = Depends(get_session),
):
    """Get a specific establishment by ID.
    
    This endpoint is public and does not require authentication.
    
    Args:
        establishment_id: The ID of the establishment
        fields: Optional list of fields to return. If not provided, all fields are returned.
        db: Database session
        
    Returns:
        Establishment data with all or specified fields
    """
    # Get the establishment
    result = await db.execute(
        select(Establishment).where(Establishment.id == establishment_id)
    )
    establishment = result.scalar_one_or_none()
    
    if not establishment:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Establecimiento no encontrado",
        )
    
    # If specific fields are requested, filter the response
    if fields:
        establishment_dict = {
            "id": establishment.id,
            "email": establishment.email,
            "name": establishment.name,
            "contact_phone": establishment.contact_phone,
            "contact_email": establishment.contact_email,
            "social_networks": establishment.social_networks,
            "website": establishment.website,
            "description": establishment.description,
            "place_id": establishment.place_id,
            "formatted_address": establishment.formatted_address,
            "latitude": establishment.latitude,
            "longitude": establishment.longitude,
            "country": establishment.country,
            "locality": establishment.locality,
            "postal_code": establishment.postal_code,
            "additional_info": establishment.additional_info,
            "type": establishment.type,
        }
        filtered_dict = {k: v for k, v in establishment_dict.items() if k in fields or k == "id" or k == "email"}
        return EstablishmentOut(**filtered_dict)
    
    return establishment


@router.get("", response_model=List[EstablishmentOut])
async def list_establishments(
    fields: Optional[List[str]] = Query(None),
    db: AsyncSession = Depends(get_session),
):
    """Get all establishments from the database.
    
    This endpoint is public and does not require authentication.
    
    Args:
        fields: Optional list of fields to return. If not provided, all fields are returned.
        db: Database session
        
    Returns:
        List of establishments with all or specified fields
    """
    # Get all establishments
    result = await db.execute(select(Establishment))
    establishments = result.scalars().all()
    
    # If specific fields are requested, filter the response
    if fields:
        filtered_establishments = []
        for establishment in establishments:
            establishment_dict = {
                "id": establishment.id,
                "email": establishment.email,
                "name": establishment.name,
                "contact_phone": establishment.contact_phone,
                "contact_email": establishment.contact_email,
                "social_networks": establishment.social_networks,
                "website": establishment.website,
                "description": establishment.description,
                "place_id": establishment.place_id,
                "formatted_address": establishment.formatted_address,
                "latitude": establishment.latitude,
                "longitude": establishment.longitude,
                "country": establishment.country,
                "locality": establishment.locality,
                "postal_code": establishment.postal_code,
                "additional_info": establishment.additional_info,
                "type": establishment.type,
            }
            filtered_dict = {k: v for k, v in establishment_dict.items() if k in fields or k == "id" or k == "email"}
            filtered_establishments.append(EstablishmentOut(**filtered_dict))
        return filtered_establishments
    
    return establishments
