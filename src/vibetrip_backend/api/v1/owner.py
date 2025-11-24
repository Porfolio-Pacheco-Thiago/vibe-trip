import random
import re
import string
from datetime import datetime, timedelta, timezone
from typing import List, Optional

from fastapi import (
    APIRouter,
    Depends,
    File,
    Form,
    HTTPException,
    Query,
    UploadFile,
    status,
)
from sqlalchemy import delete, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.future import select

import vibetrip_backend.core.security as security
from vibetrip_backend.core.mailer import create_verification_email_html, send_email
from vibetrip_backend.core.security import hash_password
from vibetrip_backend.core.storage import (
    delete_image_file,
    save_owner_upload_file,
    validate_image_file,
)
from vibetrip_backend.db.session import get_session
from vibetrip_backend.models.owner import Owner
from vibetrip_backend.schemas.owner import (
    LocationUpdate,
    OwnerAttributes,
    OwnerCreate,
    OwnerOut,
    ProfilePictureInfo,
)

router = APIRouter()


def _validate_name(name: str) -> None:
    """Validate owner name."""
    if len(name.strip()) == 0:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="El nombre no puede estar vacío",
        )
    if len(name) > 150:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="El nombre no debe exceder 150 caracteres",
        )


def _validate_contact_phone(phone: str) -> None:
    """Validate contact phone number format."""
    digits_only = re.sub(r"\D", "", phone)
    if len(digits_only) < 10:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="El número de teléfono debe tener al menos 10 dígitos",
        )


def _validate_website(website: str) -> None:
    """Validate website URL format."""
    url_pattern = r"^https?://.+\..+"
    if not re.match(url_pattern, website):
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="El sitio web debe ser una URL válida",
        )


def _validate_and_parse_social_networks(social_networks_json: str) -> List[str]:
    """
    Validate and parse social networks JSON string.

    Returns:
        List of validated social network URLs

    Raises:
        HTTPException: If JSON is invalid or URLs are malformed
    """
    import json

    try:
        networks = json.loads(social_networks_json)
    except json.JSONDecodeError:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="social_networks debe ser un JSON válido",
        )

    url_pattern = r"^https?://.+\..+"
    for url in networks:
        if not re.match(url_pattern, url):
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
                detail=f"'{url}' no es una URL válida",
            )

    return networks


async def _update_profile_picture(
    owner: Owner,
    profile_picture: UploadFile,
    owner_id: int,
) -> None:
    """
    Update owner profile picture.

    Args:
        owner: Owner instance to update
        profile_picture: Uploaded file
        owner_id: Owner ID for file storage

    Raises:
        HTTPException: If file validation or storage fails
    """
    validate_image_file(profile_picture)

    if owner.profile_picture_url:
        try:
            delete_image_file(owner.profile_picture_url)
        except:
            pass

    try:
        image_url, file_size = await save_owner_upload_file(profile_picture, owner_id)
        owner.profile_picture_url = image_url
        owner.profile_picture_original_filename = profile_picture.filename or "unknown"
        owner.profile_picture_file_size = file_size
        owner.profile_picture_mime_type = profile_picture.content_type or "image/jpeg"
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Error al procesar el archivo: {str(e)}",
        )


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


@router.get("/{owner_id}", response_model=OwnerOut, summary="Get owner by ID")
async def get_owner(
    owner_id: int,
    db: AsyncSession = Depends(get_session),
):
    """
    Get owner information by ID.
    
    Returns all owner data including profile, location, and profile picture info.
    """
    result = await db.execute(select(Owner).where(Owner.id == owner_id))
    owner = result.scalar_one_or_none()
    
    if not owner:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Dueño no encontrado",
        )
    
    return owner


@router.get(
    "/{owner_id}/profile",
    response_model=OwnerAttributes,
    summary="Get owner profile attributes",
)
async def get_owner_profile(
    owner_id: int,
    db: AsyncSession = Depends(get_session),
):
    """
    Get owner profile attributes (text fields only).
    
    Returns basic profile information excluding location and profile picture.
    """
    result = await db.execute(select(Owner).where(Owner.id == owner_id))
    owner = result.scalar_one_or_none()
    
    if not owner:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Dueño no encontrado",
        )
    
    return OwnerAttributes(
        name=owner.name,
        contact_phone=owner.contact_phone,
        contact_email=owner.contact_email,
        description=owner.description,
        website=owner.website,
        social_networks=owner.social_networks,
    )


@router.get(
    "/{owner_id}/location",
    response_model=LocationUpdate,
    summary="Get owner location",
)
async def get_owner_location(
    owner_id: int,
    db: AsyncSession = Depends(get_session),
):
    """
    Get owner location information.
    
    Returns location data including Google Places info and coordinates.
    """
    result = await db.execute(select(Owner).where(Owner.id == owner_id))
    owner = result.scalar_one_or_none()
    
    if not owner:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Dueño no encontrado",
        )
    
    return LocationUpdate(
        place_id=owner.place_id,
        formatted_address=owner.formatted_address,
        latitude=owner.latitude,
        longitude=owner.longitude,
        country=owner.country,
        locality=owner.locality,
        postal_code=owner.postal_code,
        additional_info=owner.additional_info,
    )


@router.get(
    "/{owner_id}/profile-picture",
    response_model=ProfilePictureInfo,
    summary="Get owner profile picture info",
)
async def get_owner_profile_picture(
    owner_id: int,
    db: AsyncSession = Depends(get_session),
):
    """
    Get owner profile picture information.
    
    Returns profile picture URL and metadata.
    """
    result = await db.execute(select(Owner).where(Owner.id == owner_id))
    owner = result.scalar_one_or_none()
    
    if not owner:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Dueño no encontrado",
        )
    
    return ProfilePictureInfo(
        profile_picture_url=owner.profile_picture_url,
        profile_picture_original_filename=owner.profile_picture_original_filename,
        profile_picture_file_size=owner.profile_picture_file_size,
        profile_picture_mime_type=owner.profile_picture_mime_type,
    )


@router.put("/{owner_id}", response_model=OwnerOut)
async def update_owner(
    owner_id: int,
    current_owner: Owner = Depends(security.get_current_owner),
    db: AsyncSession = Depends(get_session),
    name: Optional[str] = Form(None),
    contact_phone: Optional[str] = Form(None),
    contact_email: Optional[str] = Form(None),
    description: Optional[str] = Form(None),
    website: Optional[str] = Form(None),
    social_networks: Optional[str] = Form(None),
    profile_picture: Optional[UploadFile] = File(None),
):
    """
    Update owner profile information.

    Accepts form data with optional profile picture upload.
    """
    if current_owner.id != owner_id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="No tienes permiso para actualizar este establecimiento",
        )

    result = await db.execute(select(Owner).where(Owner.id == owner_id))
    owner = result.scalar_one_or_none()

    if not owner:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Establecimiento no encontrado",
        )

    if name is not None:
        _validate_name(name)
        owner.name = name

    if contact_phone is not None:
        if contact_phone.strip():
            _validate_contact_phone(contact_phone)
            owner.contact_phone = contact_phone
        else:
            owner.contact_phone = None

    if contact_email is not None:
        owner.contact_email = contact_email

    if description is not None:
        owner.description = description

    if website is not None:
        if website.strip():
            _validate_website(website)
            owner.website = website
        else:
            owner.website = None

    if social_networks is not None:
        if social_networks.strip():
            networks = _validate_and_parse_social_networks(social_networks)
            owner.social_networks = networks
        else:
            owner.social_networks = None

    if profile_picture is not None:
        await _update_profile_picture(owner, profile_picture, owner_id)

    await db.commit()
    await db.refresh(owner)
    return owner


@router.put("/{owner_id}/location", response_model=LocationUpdate)
async def update_owner_location(
    owner_id: int,
    payload: LocationUpdate,
    current_owner: Owner = Depends(security.get_current_owner),
    db: AsyncSession = Depends(get_session),
):
    """Update owner location from Google Places API data.

    Allows the owner owner to define or update the location of their owner
    including country, locality, place_id, postal_code, and additional information
    like floor, apartment, or geographic references.
    """
    if current_owner.id != owner_id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="No tienes permiso para actualizar este establecimiento",
        )

    result = await db.execute(select(Owner).where(Owner.id == owner_id))
    owner = result.scalar_one_or_none()

    if not owner:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Establecimiento no encontrado",
        )

    update_data = payload.model_dump(exclude_unset=True)
    for field, value in update_data.items():
        setattr(owner, field, value)

    await db.commit()
    await db.refresh(owner)
    return owner
