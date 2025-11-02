"""Tests for activity video upload functionality (US-51)."""

import io
from pathlib import Path

import pytest
from httpx import AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession

from vibetrip_backend.core.roles import ROLES
from vibetrip_backend.core.security import create_access_token, hash_password
from vibetrip_backend.core.storage import UPLOAD_DIR, MAX_VIDEOS_PER_ACTIVITY, MAX_VIDEO_DURATION, MAX_VIDEO_FILE_SIZE
from vibetrip_backend.models.activity import Activity
from vibetrip_backend.models.activity_video import ActivityVideo
from vibetrip_backend.models.establishment import Establishment


# Minimal MP4 file header for testing
# This is a simplified MP4 structure sufficient for upload tests
TEST_MP4_HEADER = (
    b'\x00\x00\x00\x20ftypisom\x00\x00\x02\x00isomiso2mp41'
    b'\x00\x00\x00\x08free'
)


def create_test_video(filename: str = "test.mp4", duration: int = 10, size_mb: float = 1.0) -> tuple:
    """
    Create a test video file.
    
    Note: This creates a minimal MP4 file header. For actual video processing,
    the backend uses ffprobe to extract duration, but this is sufficient for testing.
    """
    # Add padding to reach desired size
    target_size = int(size_mb * 1024 * 1024)
    content = TEST_MP4_HEADER + b'\x00' * (target_size - len(TEST_MP4_HEADER))
    return filename, io.BytesIO(content)


@pytest.mark.asyncio
async def test_upload_video_success(client: AsyncClient, db_session: AsyncSession):
    """
    Test successful video upload to activity.
    
    Acceptance criteria:
    - El dueño debe disponer de una opción para seleccionar y cargar videos desde su dispositivo
    - Los videos cargados deben quedar asociados a la actividad correspondiente
    """
    # Create an establishment
    establishment = Establishment(
        email="restaurant@example.com",
        hashed_password=hash_password("password123"),
        name="Test Restaurant",
    )
    db_session.add(establishment)
    await db_session.commit()
    await db_session.refresh(establishment)
    
    # Create an activity
    activity = Activity(
        titulo="Test Activity",
        descripcion="Test Description",
        tipo="experiencia",
        precio=100.00,
        establishment_id=establishment.id,
    )
    db_session.add(activity)
    await db_session.commit()
    await db_session.refresh(activity)
    
    # Create access token
    token = create_access_token(sub=str(establishment.id), role=ROLES.ESTABLISHMENT)
    
    # Upload video
    filename, file_content = create_test_video("test_video.mp4")
    files = {"file": (filename, file_content, "video/mp4")}
    
    response = await client.post(
        f"/api/v1/activities/{activity.id}/videos",
        files=files,
        headers={"Authorization": f"Bearer {token}"},
    )
    
    assert response.status_code == 201
    data = response.json()
    assert data["activity_id"] == activity.id
    assert data["original_filename"] == filename
    assert data["mime_type"] == "video/mp4"
    assert data["file_size"] > 0
    assert data["duration"] >= 0
    assert "message" in data
    assert data["message"] == "Video subido exitosamente"


@pytest.mark.asyncio
async def test_upload_multiple_videos(client: AsyncClient, db_session: AsyncSession):
    """
    Test uploading multiple videos.
    
    Acceptance criteria:
    - El sistema debe permitir subir uno o varios videos
    """
    # Create an establishment
    establishment = Establishment(
        email="restaurant@example.com",
        hashed_password=hash_password("password123"),
        name="Test Restaurant",
    )
    db_session.add(establishment)
    await db_session.commit()
    await db_session.refresh(establishment)
    
    # Create an activity
    activity = Activity(
        titulo="Test Activity",
        descripcion="Test Description",
        tipo="experiencia",
        precio=100.00,
        establishment_id=establishment.id,
    )
    db_session.add(activity)
    await db_session.commit()
    await db_session.refresh(activity)
    
    token = create_access_token(sub=str(establishment.id), role=ROLES.ESTABLISHMENT)
    
    # Upload first video
    filename1, file_content1 = create_test_video("test_video1.mp4")
    files1 = {"file": (filename1, file_content1, "video/mp4")}
    
    response1 = await client.post(
        f"/api/v1/activities/{activity.id}/videos",
        files=files1,
        headers={"Authorization": f"Bearer {token}"},
    )
    
    assert response1.status_code == 201
    
    # Upload second video
    filename2, file_content2 = create_test_video("test_video2.mp4")
    files2 = {"file": (filename2, file_content2, "video/mp4")}
    
    response2 = await client.post(
        f"/api/v1/activities/{activity.id}/videos",
        files=files2,
        headers={"Authorization": f"Bearer {token}"},
    )
    
    assert response2.status_code == 201
    
    # Verify both videos exist
    response = await client.get(f"/api/v1/activities/{activity.id}/videos")
    assert response.status_code == 200
    videos = response.json()
    assert len(videos) == 2


@pytest.mark.asyncio
async def test_upload_video_exceeds_limit(client: AsyncClient, db_session: AsyncSession):
    """
    Test that uploading videos beyond the limit is rejected.
    
    Acceptance criteria:
    - El sistema debe limitar la cantidad máxima de videos por actividad
    """
    # Create an establishment
    establishment = Establishment(
        email="restaurant@example.com",
        hashed_password=hash_password("password123"),
        name="Test Restaurant",
    )
    db_session.add(establishment)
    await db_session.commit()
    await db_session.refresh(establishment)
    
    # Create an activity
    activity = Activity(
        titulo="Test Activity",
        descripcion="Test Description",
        tipo="experiencia",
        precio=100.00,
        establishment_id=establishment.id,
    )
    db_session.add(activity)
    await db_session.commit()
    await db_session.refresh(activity)
    
    token = create_access_token(sub=str(establishment.id), role=ROLES.ESTABLISHMENT)
    
    # Upload MAX_VIDEOS_PER_ACTIVITY videos
    for i in range(MAX_VIDEOS_PER_ACTIVITY):
        filename, file_content = create_test_video(f"test_video{i}.mp4")
        files = {"file": (filename, file_content, "video/mp4")}
        
        response = await client.post(
            f"/api/v1/activities/{activity.id}/videos",
            files=files,
            headers={"Authorization": f"Bearer {token}"},
        )
        assert response.status_code == 201
    
    # Try to upload one more video (should fail)
    filename, file_content = create_test_video("test_video_extra.mp4")
    files = {"file": (filename, file_content, "video/mp4")}
    
    response = await client.post(
        f"/api/v1/activities/{activity.id}/videos",
        files=files,
        headers={"Authorization": f"Bearer {token}"},
    )
    
    assert response.status_code == 400
    assert "límite máximo" in response.json()["detail"]


@pytest.mark.asyncio
async def test_upload_video_invalid_file_type(client: AsyncClient, db_session: AsyncSession):
    """
    Test that uploading an invalid file type is rejected.
    
    Acceptance criteria:
    - El sistema debe validar el tipo de archivo
    """
    # Create an establishment
    establishment = Establishment(
        email="restaurant@example.com",
        hashed_password=hash_password("password123"),
        name="Test Restaurant",
    )
    db_session.add(establishment)
    await db_session.commit()
    await db_session.refresh(establishment)
    
    # Create an activity
    activity = Activity(
        titulo="Test Activity",
        descripcion="Test Description",
        tipo="experiencia",
        precio=100.00,
        establishment_id=establishment.id,
    )
    db_session.add(activity)
    await db_session.commit()
    await db_session.refresh(activity)
    
    token = create_access_token(sub=str(establishment.id), role=ROLES.ESTABLISHMENT)
    
    # Try to upload a non-video file
    files = {"file": ("test.txt", io.BytesIO(b"not a video"), "text/plain")}
    
    response = await client.post(
        f"/api/v1/activities/{activity.id}/videos",
        files=files,
        headers={"Authorization": f"Bearer {token}"},
    )
    
    assert response.status_code == 400
    assert "Tipo de archivo no permitido" in response.json()["detail"]


@pytest.mark.asyncio
async def test_upload_video_too_large(client: AsyncClient, db_session: AsyncSession):
    """
    Test that uploading a video that's too large is rejected.
    
    Acceptance criteria:
    - El sistema debe limitar el tamaño de los videos
    """
    # Create an establishment
    establishment = Establishment(
        email="restaurant@example.com",
        hashed_password=hash_password("password123"),
        name="Test Restaurant",
    )
    db_session.add(establishment)
    await db_session.commit()
    await db_session.refresh(establishment)
    
    # Create an activity
    activity = Activity(
        titulo="Test Activity",
        descripcion="Test Description",
        tipo="experiencia",
        precio=100.00,
        establishment_id=establishment.id,
    )
    db_session.add(activity)
    await db_session.commit()
    await db_session.refresh(activity)
    
    token = create_access_token(sub=str(establishment.id), role=ROLES.ESTABLISHMENT)
    
    # Try to upload a video larger than MAX_VIDEO_FILE_SIZE
    size_mb = (MAX_VIDEO_FILE_SIZE / 1024 / 1024) + 1
    filename, file_content = create_test_video("large_video.mp4", size_mb=size_mb)
    files = {"file": (filename, file_content, "video/mp4")}
    
    response = await client.post(
        f"/api/v1/activities/{activity.id}/videos",
        files=files,
        headers={"Authorization": f"Bearer {token}"},
    )
    
    assert response.status_code == 400
    assert "demasiado grande" in response.json()["detail"]


@pytest.mark.asyncio
async def test_get_activity_videos(client: AsyncClient, db_session: AsyncSession):
    """
    Test retrieving all videos for an activity.
    
    Acceptance criteria:
    - Los videos subidos deben visualizarse en la vista pública de la actividad
    """
    # Create an establishment
    establishment = Establishment(
        email="restaurant@example.com",
        hashed_password=hash_password("password123"),
        name="Test Restaurant",
    )
    db_session.add(establishment)
    await db_session.commit()
    await db_session.refresh(establishment)
    
    # Create an activity
    activity = Activity(
        titulo="Test Activity",
        descripcion="Test Description",
        tipo="experiencia",
        precio=100.00,
        establishment_id=establishment.id,
    )
    db_session.add(activity)
    await db_session.commit()
    await db_session.refresh(activity)
    
    # Add some videos directly to the database
    video1 = ActivityVideo(
        activity_id=activity.id,
        video_url="/uploads/test1.mp4",
        original_filename="test1.mp4",
        file_size=1024,
        mime_type="video/mp4",
        duration=30,
    )
    video2 = ActivityVideo(
        activity_id=activity.id,
        video_url="/uploads/test2.mp4",
        original_filename="test2.mp4",
        file_size=2048,
        mime_type="video/mp4",
        duration=60,
    )
    db_session.add_all([video1, video2])
    await db_session.commit()
    
    # Get videos
    response = await client.get(f"/api/v1/activities/{activity.id}/videos")
    
    assert response.status_code == 200
    videos = response.json()
    assert len(videos) == 2
    assert all(v["activity_id"] == activity.id for v in videos)


@pytest.mark.asyncio
async def test_get_videos_activity_not_found(client: AsyncClient, db_session: AsyncSession):
    """Test that getting videos for non-existent activity returns 404."""
    response = await client.get("/api/v1/activities/99999/videos")
    
    assert response.status_code == 404
    assert "no encontrada" in response.json()["detail"]


@pytest.mark.asyncio
async def test_delete_video_success(client: AsyncClient, db_session: AsyncSession):
    """
    Test successful video deletion.
    
    Acceptance criteria:
    - El dueño debe poder eliminar videos de sus actividades
    """
    # Create an establishment
    establishment = Establishment(
        email="restaurant@example.com",
        hashed_password=hash_password("password123"),
        name="Test Restaurant",
    )
    db_session.add(establishment)
    await db_session.commit()
    await db_session.refresh(establishment)
    
    # Create an activity
    activity = Activity(
        titulo="Test Activity",
        descripcion="Test Description",
        tipo="experiencia",
        precio=100.00,
        establishment_id=establishment.id,
    )
    db_session.add(activity)
    await db_session.commit()
    await db_session.refresh(activity)
    
    # Add a video
    video = ActivityVideo(
        activity_id=activity.id,
        video_url="/uploads/test.mp4",
        original_filename="test.mp4",
        file_size=1024,
        mime_type="video/mp4",
        duration=30,
    )
    db_session.add(video)
    await db_session.commit()
    await db_session.refresh(video)
    
    token = create_access_token(sub=str(establishment.id), role=ROLES.ESTABLISHMENT)
    
    # Delete the video
    response = await client.delete(
        f"/api/v1/activities/{activity.id}/videos/{video.id}",
        headers={"Authorization": f"Bearer {token}"},
    )
    
    assert response.status_code == 204
    
    # Verify video is deleted
    response = await client.get(f"/api/v1/activities/{activity.id}/videos")
    assert response.status_code == 200
    videos = response.json()
    assert len(videos) == 0


@pytest.mark.asyncio
async def test_delete_video_not_found(client: AsyncClient, db_session: AsyncSession):
    """Test that deleting a non-existent video returns 404."""
    # Create an establishment
    establishment = Establishment(
        email="restaurant@example.com",
        hashed_password=hash_password("password123"),
        name="Test Restaurant",
    )
    db_session.add(establishment)
    await db_session.commit()
    await db_session.refresh(establishment)
    
    # Create an activity
    activity = Activity(
        titulo="Test Activity",
        descripcion="Test Description",
        tipo="experiencia",
        precio=100.00,
        establishment_id=establishment.id,
    )
    db_session.add(activity)
    await db_session.commit()
    await db_session.refresh(activity)
    
    token = create_access_token(sub=str(establishment.id), role=ROLES.ESTABLISHMENT)
    
    response = await client.delete(
        f"/api/v1/activities/{activity.id}/videos/99999",
        headers={"Authorization": f"Bearer {token}"},
    )
    
    assert response.status_code == 404
    assert "no encontrado" in response.json()["detail"]


@pytest.mark.asyncio
async def test_delete_video_unauthorized(client: AsyncClient, db_session: AsyncSession):
    """Test that only the activity owner can delete videos."""
    # Create first establishment (owner)
    establishment1 = Establishment(
        email="owner@example.com",
        hashed_password=hash_password("password123"),
        name="Owner Restaurant",
    )
    db_session.add(establishment1)
    await db_session.commit()
    await db_session.refresh(establishment1)
    
    # Create second establishment (not owner)
    establishment2 = Establishment(
        email="other@example.com",
        hashed_password=hash_password("password123"),
        name="Other Restaurant",
    )
    db_session.add(establishment2)
    await db_session.commit()
    await db_session.refresh(establishment2)
    
    # Create an activity owned by establishment1
    activity = Activity(
        titulo="Test Activity",
        descripcion="Test Description",
        tipo="experiencia",
        precio=100.00,
        establishment_id=establishment1.id,
    )
    db_session.add(activity)
    await db_session.commit()
    await db_session.refresh(activity)
    
    # Add a video
    video = ActivityVideo(
        activity_id=activity.id,
        video_url="/uploads/test.mp4",
        original_filename="test.mp4",
        file_size=1024,
        mime_type="video/mp4",
        duration=30,
    )
    db_session.add(video)
    await db_session.commit()
    await db_session.refresh(video)
    
    # Try to delete with establishment2's token (not the owner)
    token2 = create_access_token(sub=str(establishment2.id), role=ROLES.ESTABLISHMENT)
    
    response = await client.delete(
        f"/api/v1/activities/{activity.id}/videos/{video.id}",
        headers={"Authorization": f"Bearer {token2}"},
    )
    
    assert response.status_code == 403
    assert "No tienes permiso" in response.json()["detail"]


@pytest.mark.asyncio
async def test_upload_video_unauthorized(client: AsyncClient, db_session: AsyncSession):
    """Test that only the activity owner can upload videos."""
    # Create first establishment (owner)
    establishment1 = Establishment(
        email="owner@example.com",
        hashed_password=hash_password("password123"),
        name="Owner Restaurant",
    )
    db_session.add(establishment1)
    await db_session.commit()
    await db_session.refresh(establishment1)
    
    # Create second establishment (not owner)
    establishment2 = Establishment(
        email="other@example.com",
        hashed_password=hash_password("password123"),
        name="Other Restaurant",
    )
    db_session.add(establishment2)
    await db_session.commit()
    await db_session.refresh(establishment2)
    
    # Create an activity owned by establishment1
    activity = Activity(
        titulo="Test Activity",
        descripcion="Test Description",
        tipo="experiencia",
        precio=100.00,
        establishment_id=establishment1.id,
    )
    db_session.add(activity)
    await db_session.commit()
    await db_session.refresh(activity)
    
    # Try to upload with establishment2's token (not the owner)
    token2 = create_access_token(sub=str(establishment2.id), role=ROLES.ESTABLISHMENT)
    
    filename, file_content = create_test_video("test_video.mp4")
    files = {"file": (filename, file_content, "video/mp4")}
    
    response = await client.post(
        f"/api/v1/activities/{activity.id}/videos",
        files=files,
        headers={"Authorization": f"Bearer {token2}"},
    )
    
    assert response.status_code == 403
    assert "No tienes permiso" in response.json()["detail"]


@pytest.mark.asyncio
async def test_upload_video_activity_not_found(client: AsyncClient, db_session: AsyncSession):
    """Test that uploading to non-existent activity returns 404."""
    # Create an establishment
    establishment = Establishment(
        email="restaurant@example.com",
        hashed_password=hash_password("password123"),
        name="Test Restaurant",
    )
    db_session.add(establishment)
    await db_session.commit()
    await db_session.refresh(establishment)
    
    token = create_access_token(sub=str(establishment.id), role=ROLES.ESTABLISHMENT)
    
    filename, file_content = create_test_video("test_video.mp4")
    files = {"file": (filename, file_content, "video/mp4")}
    
    response = await client.post(
        "/api/v1/activities/99999/videos",
        files=files,
        headers={"Authorization": f"Bearer {token}"},
    )
    
    assert response.status_code == 404
    assert "no encontrada" in response.json()["detail"]


@pytest.mark.asyncio
async def test_upload_mov_video(client: AsyncClient, db_session: AsyncSession):
    """Test uploading a MOV video file."""
    # Create an establishment
    establishment = Establishment(
        email="restaurant@example.com",
        hashed_password=hash_password("password123"),
        name="Test Restaurant",
    )
    db_session.add(establishment)
    await db_session.commit()
    await db_session.refresh(establishment)
    
    # Create an activity
    activity = Activity(
        titulo="Test Activity",
        descripcion="Test Description",
        tipo="experiencia",
        precio=100.00,
        establishment_id=establishment.id,
    )
    db_session.add(activity)
    await db_session.commit()
    await db_session.refresh(activity)
    
    token = create_access_token(sub=str(establishment.id), role=ROLES.ESTABLISHMENT)
    
    # Upload MOV video
    filename, file_content = create_test_video("test_video.mov")
    files = {"file": (filename, file_content, "video/quicktime")}
    
    response = await client.post(
        f"/api/v1/activities/{activity.id}/videos",
        files=files,
        headers={"Authorization": f"Bearer {token}"},
    )
    
    assert response.status_code == 201
    data = response.json()
    assert data["mime_type"] == "video/quicktime"


@pytest.mark.asyncio
async def test_get_videos_returns_empty_list(client: AsyncClient, db_session: AsyncSession):
    """Test that getting videos for an activity with no videos returns empty list."""
    # Create an establishment
    establishment = Establishment(
        email="restaurant@example.com",
        hashed_password=hash_password("password123"),
        name="Test Restaurant",
    )
    db_session.add(establishment)
    await db_session.commit()
    await db_session.refresh(establishment)
    
    # Create an activity
    activity = Activity(
        titulo="Test Activity",
        descripcion="Test Description",
        tipo="experiencia",
        precio=100.00,
        establishment_id=establishment.id,
    )
    db_session.add(activity)
    await db_session.commit()
    await db_session.refresh(activity)
    
    response = await client.get(f"/api/v1/activities/{activity.id}/videos")
    
    assert response.status_code == 200
    videos = response.json()
    assert videos == []


@pytest.mark.asyncio
async def test_upload_without_authentication(client: AsyncClient, db_session: AsyncSession):
    """Test that uploading without authentication fails."""
    # Create an establishment
    establishment = Establishment(
        email="restaurant@example.com",
        hashed_password=hash_password("password123"),
        name="Test Restaurant",
    )
    db_session.add(establishment)
    await db_session.commit()
    await db_session.refresh(establishment)
    
    # Create an activity
    activity = Activity(
        titulo="Test Activity",
        descripcion="Test Description",
        tipo="experiencia",
        precio=100.00,
        establishment_id=establishment.id,
    )
    db_session.add(activity)
    await db_session.commit()
    await db_session.refresh(activity)
    
    filename, file_content = create_test_video("test_video.mp4")
    files = {"file": (filename, file_content, "video/mp4")}
    
    response = await client.post(
        f"/api/v1/activities/{activity.id}/videos",
        files=files,
    )
    
    assert response.status_code == 403


@pytest.mark.asyncio
async def test_error_message_on_upload_failure(client: AsyncClient, db_session: AsyncSession):
    """
    Test that clear error messages are shown on upload failure.
    
    Acceptance criteria:
    - Si la carga de un video falla, debe mostrarse un mensaje de error claro
    """
    # Create an establishment
    establishment = Establishment(
        email="restaurant@example.com",
        hashed_password=hash_password("password123"),
        name="Test Restaurant",
    )
    db_session.add(establishment)
    await db_session.commit()
    await db_session.refresh(establishment)
    
    # Create an activity
    activity = Activity(
        titulo="Test Activity",
        descripcion="Test Description",
        tipo="experiencia",
        precio=100.00,
        establishment_id=establishment.id,
    )
    db_session.add(activity)
    await db_session.commit()
    await db_session.refresh(activity)
    
    token = create_access_token(sub=str(establishment.id), role=ROLES.ESTABLISHMENT)
    
    # Try to upload invalid file type
    files = {"file": ("test.txt", io.BytesIO(b"not a video"), "text/plain")}
    
    response = await client.post(
        f"/api/v1/activities/{activity.id}/videos",
        files=files,
        headers={"Authorization": f"Bearer {token}"},
    )
    
    assert response.status_code == 400
    data = response.json()
    assert "detail" in data
    assert "Tipo de archivo no permitido" in data["detail"]


@pytest.mark.asyncio
async def test_confirmation_message_on_success(client: AsyncClient, db_session: AsyncSession):
    """
    Test that a clear confirmation message is returned on successful upload.
    
    Acceptance criteria:
    - El dueño debe recibir una confirmación clara de que los videos fueron guardados correctamente
    """
    # Create an establishment
    establishment = Establishment(
        email="restaurant@example.com",
        hashed_password=hash_password("password123"),
        name="Test Restaurant",
    )
    db_session.add(establishment)
    await db_session.commit()
    await db_session.refresh(establishment)
    
    # Create an activity
    activity = Activity(
        titulo="Test Activity",
        descripcion="Test Description",
        tipo="experiencia",
        precio=100.00,
        establishment_id=establishment.id,
    )
    db_session.add(activity)
    await db_session.commit()
    await db_session.refresh(activity)
    
    token = create_access_token(sub=str(establishment.id), role=ROLES.ESTABLISHMENT)
    
    filename, file_content = create_test_video("test_video.mp4")
    files = {"file": (filename, file_content, "video/mp4")}
    
    response = await client.post(
        f"/api/v1/activities/{activity.id}/videos",
        files=files,
        headers={"Authorization": f"Bearer {token}"},
    )
    
    assert response.status_code == 201
    data = response.json()
    assert "message" in data
    assert data["message"] == "Video subido exitosamente"
    assert "id" in data
    assert "video_url" in data
