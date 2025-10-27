"""API endpoints for establishment video management."""

from pathlib import Path
from typing import List

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile, status
from fastapi.responses import FileResponse
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from vibetrip_backend.core.security import get_current_establishment
from vibetrip_backend.core.storage import (
    MAX_VIDEOS_PER_ESTABLISHMENT,
    delete_video_file,
    save_video_file,
    validate_video_file,
)
from vibetrip_backend.db.session import get_session
from vibetrip_backend.models.establishment import Establishment
from vibetrip_backend.models.establishment_video import EstablishmentVideo
from vibetrip_backend.schemas.establishment_video import (
    EstablishmentVideoOut,
    EstablishmentVideoUploadResponse,
)

router = APIRouter()


@router.post(
    "/{establishment_id}/videos",
    response_model=EstablishmentVideoUploadResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Subir video al establecimiento",
)
async def upload_establishment_video(
    establishment_id: int,
    file: UploadFile = File(...),
    current_establishment: Establishment = Depends(get_current_establishment),
    db: AsyncSession = Depends(get_session),
):
    """
    Upload a new video for an establishment.
    
    - **establishment_id**: ID of the establishment
    - **file**: Video file to upload (MP4, MPEG, MOV, AVI, WebM)
    
    Returns the uploaded video information.
    """
    # Check if the current establishment matches the target establishment
    if current_establishment.id != establishment_id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="No tienes permiso para subir videos a este establecimiento",
        )
    
    # Verify establishment exists
    result = await db.execute(
        select(Establishment).where(Establishment.id == establishment_id)
    )
    establishment = result.scalar_one_or_none()
    if not establishment:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Establecimiento no encontrado",
        )
    
    # Check video count limit
    count_result = await db.execute(
        select(func.count(EstablishmentVideo.id)).where(
            EstablishmentVideo.establishment_id == establishment_id
        )
    )
    video_count = count_result.scalar_one()
    
    if video_count >= MAX_VIDEOS_PER_ESTABLISHMENT:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Se ha alcanzado el límite máximo de {MAX_VIDEOS_PER_ESTABLISHMENT} videos por establecimiento",
        )
    
    # Validate file
    validate_video_file(file)
    
    # Save file to disk and extract duration
    try:
        video_url, file_size, duration = await save_video_file(file, establishment_id)
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Error al procesar el archivo: {str(e)}",
        )
    
    # Create database record
    video = EstablishmentVideo(
        establishment_id=establishment_id,
        video_url=video_url,
        original_filename=file.filename or "unknown",
        file_size=file_size,
        mime_type=file.content_type or "application/octet-stream",
        duration=duration,
    )
    db.add(video)
    await db.commit()
    await db.refresh(video)
    
    return EstablishmentVideoUploadResponse(
        id=video.id,
        establishment_id=video.establishment_id,
        video_url=video.video_url,
        original_filename=video.original_filename,
        file_size=video.file_size,
        mime_type=video.mime_type,
        duration=video.duration,
    )


@router.get(
    "/{establishment_id}/videos",
    response_model=List[EstablishmentVideoOut],
    summary="Obtener videos del establecimiento",
)
async def get_establishment_videos(
    establishment_id: int,
    db: AsyncSession = Depends(get_session),
):
    """
    Retrieve all videos for an establishment.
    
    - **establishment_id**: ID of the establishment
    
    Returns a list of all videos associated with the establishment.
    """
    # Verify establishment exists
    result = await db.execute(
        select(Establishment).where(Establishment.id == establishment_id)
    )
    establishment = result.scalar_one_or_none()
    if not establishment:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Establecimiento no encontrado",
        )
    
    # Get all videos for the establishment
    videos_result = await db.execute(
        select(EstablishmentVideo)
        .where(EstablishmentVideo.establishment_id == establishment_id)
        .order_by(EstablishmentVideo.created_at.desc())
    )
    videos = videos_result.scalars().all()
    
    return videos


@router.delete(
    "/{establishment_id}/videos/{video_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Eliminar video del establecimiento",
)
async def delete_establishment_video(
    establishment_id: int,
    video_id: int,
    current_establishment: Establishment = Depends(get_current_establishment),
    db: AsyncSession = Depends(get_session),
):
    """
    Delete a specific video from an establishment.
    
    - **establishment_id**: ID of the establishment
    - **video_id**: ID of the video to delete
    
    Returns 204 No Content on success.
    """
    # Check if the current establishment matches the target establishment
    if current_establishment.id != establishment_id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="No tienes permiso para eliminar videos de este establecimiento",
        )
    
    # Get the video
    result = await db.execute(
        select(EstablishmentVideo).where(
            EstablishmentVideo.id == video_id,
            EstablishmentVideo.establishment_id == establishment_id,
        )
    )
    video = result.scalar_one_or_none()
    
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
    "/{establishment_id}/videos/{video_id}/file",
    summary="Obtener archivo de video",
    response_class=FileResponse,
)
async def get_establishment_video_file(
    establishment_id: int,
    video_id: int,
    db: AsyncSession = Depends(get_session),
):
    """
    Retrieve the actual video file.
    
    - **establishment_id**: ID of the establishment
    - **video_id**: ID of the video
    
    Returns the video file.
    """
    # Get the video metadata
    result = await db.execute(
        select(EstablishmentVideo).where(
            EstablishmentVideo.id == video_id,
            EstablishmentVideo.establishment_id == establishment_id,
        )
    )
    video = result.scalar_one_or_none()
    
    if not video:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Video no encontrado",
        )
    
    # Check if file exists
    # Handle both absolute paths (starting with /) and paths with leading slash stripped
    file_path = Path(video.video_url)
    if not file_path.exists():
        # Try without the leading slash if it has one
        if video.video_url.startswith('/'):
            file_path = Path(video.video_url[1:])
    if not file_path.exists():
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Archivo de video no encontrado",
        )
    
    # Return the file
    return FileResponse(
        path=str(file_path),
        media_type=video.mime_type,
        filename=video.original_filename,
    )
