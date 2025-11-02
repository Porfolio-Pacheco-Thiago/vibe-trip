"""API endpoints for activity video management."""

from typing import List

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile, status
from fastapi.responses import FileResponse
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from vibetrip_backend.core.security import get_current_establishment
from vibetrip_backend.core.storage import (
    MAX_VIDEOS_PER_ACTIVITY,
    delete_video_file,
    resolve_video_path,
    save_activity_video_file,
    validate_video_file,
)
from vibetrip_backend.db.session import get_session
from vibetrip_backend.models.activity import Activity
from vibetrip_backend.models.activity_video import ActivityVideo
from vibetrip_backend.models.establishment import Establishment
from vibetrip_backend.schemas.activity_video import (
    ActivityVideoOut,
    ActivityVideoUploadResponse,
)

router = APIRouter()


@router.post(
    "/{activity_id}/videos",
    response_model=ActivityVideoUploadResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Subir video a la actividad",
)
async def upload_activity_video(
    activity_id: int,
    file: UploadFile = File(...),
    current_establishment: Establishment = Depends(get_current_establishment),
    db: AsyncSession = Depends(get_session),
):
    """
    Upload a new video for an activity.
    
    - **activity_id**: ID of the activity
    - **file**: Video file to upload (MP4, MPEG, MOV, AVI, WebM)
    
    Returns the uploaded video information.
    """
    # Verify activity exists and get it
    result = await db.execute(
        select(Activity).where(Activity.id == activity_id)
    )
    activity = result.scalar_one_or_none()
    if not activity:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Actividad no encontrada",
        )
    
    # Check if the current establishment owns the activity
    if activity.establishment_id != current_establishment.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="No tienes permiso para subir videos a esta actividad",
        )
    
    # Check video count limit
    count_result = await db.execute(
        select(func.count(ActivityVideo.id)).where(
            ActivityVideo.activity_id == activity_id
        )
    )
    video_count = count_result.scalar_one()
    
    if video_count >= MAX_VIDEOS_PER_ACTIVITY:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Se ha alcanzado el límite máximo de {MAX_VIDEOS_PER_ACTIVITY} videos por actividad",
        )
    
    # Validate file
    validate_video_file(file)
    
    # Save file to disk and extract duration
    try:
        video_url, file_size, duration = await save_activity_video_file(file, activity_id)
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Error al procesar el archivo: {str(e)}",
        )
    
    # Create database record
    video = ActivityVideo(
        activity_id=activity_id,
        video_url=video_url,
        original_filename=file.filename or "unknown",
        file_size=file_size,
        mime_type=file.content_type or "application/octet-stream",
        duration=duration,
    )
    db.add(video)
    await db.commit()
    await db.refresh(video)
    
    return ActivityVideoUploadResponse(
        id=video.id,
        activity_id=video.activity_id,
        video_url=video.video_url,
        original_filename=video.original_filename,
        file_size=video.file_size,
        mime_type=video.mime_type,
        duration=video.duration,
    )


@router.get(
    "/{activity_id}/videos",
    response_model=List[ActivityVideoOut],
    summary="Obtener videos de la actividad",
)
async def get_activity_videos(
    activity_id: int,
    db: AsyncSession = Depends(get_session),
):
    """
    Retrieve all videos for an activity.
    
    - **activity_id**: ID of the activity
    
    Returns a list of all videos associated with the activity.
    """
    # Verify activity exists
    result = await db.execute(
        select(Activity).where(Activity.id == activity_id)
    )
    activity = result.scalar_one_or_none()
    if not activity:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Actividad no encontrada",
        )
    
    # Get all videos for the activity
    videos_result = await db.execute(
        select(ActivityVideo)
        .where(ActivityVideo.activity_id == activity_id)
        .order_by(ActivityVideo.created_at.desc())
    )
    videos = videos_result.scalars().all()
    
    return videos


@router.delete(
    "/{activity_id}/videos/{video_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Eliminar video de la actividad",
)
async def delete_activity_video(
    activity_id: int,
    video_id: int,
    current_establishment: Establishment = Depends(get_current_establishment),
    db: AsyncSession = Depends(get_session),
):
    """
    Delete a specific video from an activity.
    
    - **activity_id**: ID of the activity
    - **video_id**: ID of the video to delete
    
    Returns 204 No Content on success.
    """
    # Get the activity
    activity_result = await db.execute(
        select(Activity).where(Activity.id == activity_id)
    )
    activity = activity_result.scalar_one_or_none()
    
    if not activity:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Actividad no encontrada",
        )
    
    # Check if the current establishment owns the activity
    if activity.establishment_id != current_establishment.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="No tienes permiso para eliminar videos de esta actividad",
        )
    
    # Get the video
    result = await db.execute(
        select(ActivityVideo).where(
            ActivityVideo.id == video_id,
            ActivityVideo.activity_id == activity_id,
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
    "/{activity_id}/videos/{video_id}/file",
    summary="Obtener archivo de video",
    response_class=FileResponse,
)
async def get_activity_video_file(
    activity_id: int,
    video_id: int,
    db: AsyncSession = Depends(get_session),
):
    """
    Retrieve the actual video file.
    
    - **activity_id**: ID of the activity
    - **video_id**: ID of the video
    
    Returns the video file.
    """
    # Get the video metadata
    result = await db.execute(
        select(ActivityVideo).where(
            ActivityVideo.id == video_id,
            ActivityVideo.activity_id == activity_id,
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
