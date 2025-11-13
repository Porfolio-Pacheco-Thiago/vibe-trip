"""API endpoints for tours agency video management."""

from typing import List

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile, status
from fastapi.responses import FileResponse
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from vibetrip_backend.core.security import get_current_owner
from vibetrip_backend.core.storage import (
    MAX_VIDEOS_PER_ESTABLISHMENT,
    delete_video_file,
    resolve_video_path,
    save_establishment_video_file,
    validate_video_file,
)
from vibetrip_backend.db.session import get_session
from vibetrip_backend.models.owner import Owner
from vibetrip_backend.models.tours_agency import ToursAgency
from vibetrip_backend.models.tours_agency_video import ToursAgencyVideo
from vibetrip_backend.schemas.tours_agency_video import (
    ToursAgencyVideoOut,
    ToursAgencyVideoUploadResponse,
)

router = APIRouter()


@router.post(
    "/{tours_agency_id}/videos",
    response_model=ToursAgencyVideoUploadResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Subir video a la agencia de tours",
)
async def upload_tours_agency_video(
    tours_agency_id: int,
    file: UploadFile = File(...),
    current_owner: Owner = Depends(get_current_owner),
    db: AsyncSession = Depends(get_session),
):
    """
    Upload a new video for a tours agency.
    
    - **tours_agency_id**: ID of the tours agency
    - **file**: Video file to upload (MP4, MPEG, MOV, AVI, WebM)
    
    Returns the uploaded video information.
    """
    # Verify tours agency exists
    result = await db.execute(
        select(ToursAgency).where(ToursAgency.id == tours_agency_id)
    )
    tours_agency = result.scalar_one_or_none()
    if not tours_agency:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Agencia de tours no encontrada",
        )
    
    # Check if the current owner owns the tours agency
    if tours_agency.owner_id != current_owner.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="No tienes permiso para subir videos a esta agencia de tours",
        )
    
    # Check video count limit
    count_result = await db.execute(
        select(func.count(ToursAgencyVideo.id)).where(
            ToursAgencyVideo.tours_agency_id == tours_agency_id
        )
    )
    video_count = count_result.scalar_one()
    
    if video_count >= MAX_VIDEOS_PER_ESTABLISHMENT:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Se ha alcanzado el límite máximo de {MAX_VIDEOS_PER_ESTABLISHMENT} videos por agencia de tours",
        )
    
    # Validate file
    validate_video_file(file)
    
    # Save file to disk and extract duration
    try:
        video_url, file_size, duration = await save_establishment_video_file(file, tours_agency_id)
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Error al procesar el archivo: {str(e)}",
        )
    
    # Create database record
    video = ToursAgencyVideo(
        tours_agency_id=tours_agency_id,
        video_url=video_url,
        original_filename=file.filename or "unknown",
        file_size=file_size,
        mime_type=file.content_type or "application/octet-stream",
        duration=duration,
    )
    db.add(video)
    await db.commit()
    await db.refresh(video)
    
    return ToursAgencyVideoUploadResponse(
        id=video.id,
        tours_agency_id=video.tours_agency_id,
        video_url=video.video_url,
        original_filename=video.original_filename,
        file_size=video.file_size,
        mime_type=video.mime_type,
        duration=video.duration,
    )


@router.get(
    "/{tours_agency_id}/videos",
    response_model=List[ToursAgencyVideoOut],
    summary="Obtener videos de la agencia de tours",
)
async def get_tours_agency_videos(
    tours_agency_id: int,
    db: AsyncSession = Depends(get_session),
):
    """
    Retrieve all videos for a tours agency.
    
    - **tours_agency_id**: ID of the tours agency
    
    Returns a list of all videos associated with the tours agency.
    """
    # Verify tours agency exists
    result = await db.execute(
        select(ToursAgency).where(ToursAgency.id == tours_agency_id)
    )
    tours_agency = result.scalar_one_or_none()
    if not tours_agency:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Agencia de tours no encontrada",
        )
    
    # Get all videos for the tours agency
    videos_result = await db.execute(
        select(ToursAgencyVideo)
        .where(ToursAgencyVideo.tours_agency_id == tours_agency_id)
        .order_by(ToursAgencyVideo.created_at.desc())
    )
    videos = videos_result.scalars().all()
    
    return videos


@router.delete(
    "/{tours_agency_id}/videos/{video_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Eliminar video de la agencia de tours",
)
async def delete_tours_agency_video(
    tours_agency_id: int,
    video_id: int,
    current_owner: Owner = Depends(get_current_owner),
    db: AsyncSession = Depends(get_session),
):
    """
    Delete a specific video from a tours agency.
    
    - **tours_agency_id**: ID of the tours agency
    - **video_id**: ID of the video to delete
    
    Returns 204 No Content on success.
    """
    # Get the tours agency
    result = await db.execute(
        select(ToursAgency).where(ToursAgency.id == tours_agency_id)
    )
    tours_agency = result.scalar_one_or_none()
    if not tours_agency:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Agencia de tours no encontrada",
        )
    
    # Check if the current owner owns the tours agency
    if tours_agency.owner_id != current_owner.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="No tienes permiso para eliminar videos de esta agencia de tours",
        )
    
    # Get the video
    video_result = await db.execute(
        select(ToursAgencyVideo).where(
            ToursAgencyVideo.id == video_id,
            ToursAgencyVideo.tours_agency_id == tours_agency_id,
        )
    )
    video = video_result.scalar_one_or_none()
    
    if not video:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Video no encontrado",
        )
    
    # Delete file from disk
    delete_video_file(video.video_url)
    
    # Delete from database
    await db.delete(video)
    await db.commit()


@router.get(
    "/{tours_agency_id}/videos/{video_id}/file",
    summary="Obtener archivo de video",
    response_class=FileResponse,
)
async def get_tours_agency_video_file(
    tours_agency_id: int,
    video_id: int,
    db: AsyncSession = Depends(get_session),
):
    """
    Retrieve the actual video file.
    
    - **tours_agency_id**: ID of the tours agency
    - **video_id**: ID of the video
    
    Returns the video file.
    """
    # Get the video metadata
    result = await db.execute(
        select(ToursAgencyVideo).where(
            ToursAgencyVideo.id == video_id,
            ToursAgencyVideo.tours_agency_id == tours_agency_id,
        )
    )
    video = result.scalar_one_or_none()
    
    if not video:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Video no encontrado",
        )
    
    # Resolve video path (handles both relative and absolute paths)
    file_path = resolve_video_path(video.video_url)
    
    if not file_path.exists():
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Archivo de video no encontrado",
        )
    
    # Return the file (use absolute path for FileResponse)
    return FileResponse(
        path=str(file_path),
        media_type=video.mime_type,
        filename=video.original_filename,
    )
