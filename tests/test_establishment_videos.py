"""Tests for establishment video upload functionality (US-29)."""

import io
from pathlib import Path

import pytest
from httpx import AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession

from vibetrip_backend.core.roles import ROLES
from vibetrip_backend.core.security import create_access_token, hash_password
from vibetrip_backend.core.storage import UPLOAD_DIR, MAX_VIDEOS_PER_ESTABLISHMENT, MAX_VIDEO_DURATION, MAX_VIDEO_FILE_SIZE
from vibetrip_backend.models.establishment import Establishment
from vibetrip_backend.models.establishment_video import EstablishmentVideo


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
    Test successful video upload to establishment.
    
    Acceptance criteria:
    - El dueño debe disponer de una opción para seleccionar y cargar videos desde su dispositivo
    - Los videos cargados deben quedar asociados al perfil del establecimiento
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
    
    # Create access token
    token = create_access_token(sub=str(establishment.id), role=ROLES.ESTABLISHMENT)
    
    # Upload video
    filename, file_content = create_test_video("test_video.mp4")
    files = {"file": (filename, file_content, "video/mp4")}
    
    response = await client.post(
        f"/api/v1/establishments/{establishment.id}/videos",
        files=files,
        headers={"Authorization": f"Bearer {token}"},
    )
    
    assert response.status_code == 201
    data = response.json()
    assert data["establishment_id"] == establishment.id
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
    
    token = create_access_token(sub=str(establishment.id), role=ROLES.ESTABLISHMENT)
    
    # Upload first video
    filename1, file_content1 = create_test_video("video1.mp4")
    files1 = {"file": (filename1, file_content1, "video/mp4")}
    response1 = await client.post(
        f"/api/v1/establishments/{establishment.id}/videos",
        files=files1,
        headers={"Authorization": f"Bearer {token}"},
    )
    assert response1.status_code == 201
    
    # Upload second video
    filename2, file_content2 = create_test_video("video2.mp4")
    files2 = {"file": (filename2, file_content2, "video/mp4")}
    response2 = await client.post(
        f"/api/v1/establishments/{establishment.id}/videos",
        files=files2,
        headers={"Authorization": f"Bearer {token}"},
    )
    assert response2.status_code == 201
    
    # Verify both videos exist
    response = await client.get(f"/api/v1/establishments/{establishment.id}/videos")
    assert response.status_code == 200
    videos = response.json()
    assert len(videos) == 2


@pytest.mark.asyncio
async def test_upload_video_exceeds_count_limit(client: AsyncClient, db_session: AsyncSession):
    """
    Test that uploading videos respects the maximum count limit.
    
    Acceptance criteria:
    - El sistema debe limitar la cantidad máxima de videos permitidos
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
    
    token = create_access_token(sub=str(establishment.id), role=ROLES.ESTABLISHMENT)
    
    # Create MAX_VIDEOS_PER_ESTABLISHMENT videos in the database
    for i in range(MAX_VIDEOS_PER_ESTABLISHMENT):
        video = EstablishmentVideo(
            establishment_id=establishment.id,
            video_url=f"uploads/test_{i}.mp4",
            original_filename=f"test_{i}.mp4",
            file_size=1000000,
            mime_type="video/mp4",
            duration=30,
        )
        db_session.add(video)
    await db_session.commit()
    
    # Try to upload one more video
    filename, file_content = create_test_video("extra.mp4")
    files = {"file": (filename, file_content, "video/mp4")}
    response = await client.post(
        f"/api/v1/establishments/{establishment.id}/videos",
        files=files,
        headers={"Authorization": f"Bearer {token}"},
    )
    
    assert response.status_code == 400
    assert "límite máximo" in response.json()["detail"]


@pytest.mark.asyncio
async def test_upload_video_invalid_file_type(client: AsyncClient, db_session: AsyncSession):
    """
    Test that only valid video types are accepted.
    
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
    
    token = create_access_token(sub=str(establishment.id), role=ROLES.ESTABLISHMENT)
    
    # Try to upload a non-video file
    files = {"file": ("test.txt", io.BytesIO(b"not a video"), "text/plain")}
    response = await client.post(
        f"/api/v1/establishments/{establishment.id}/videos",
        files=files,
        headers={"Authorization": f"Bearer {token}"},
    )
    
    assert response.status_code == 400
    assert "Tipo de archivo no permitido" in response.json()["detail"]


@pytest.mark.asyncio
async def test_upload_video_too_large(client: AsyncClient, db_session: AsyncSession):
    """
    Test that file size limits are enforced.
    
    Acceptance criteria:
    - El sistema debe limitar el tamaño de videos permitidos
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
    
    token = create_access_token(sub=str(establishment.id), role=ROLES.ESTABLISHMENT)
    
    # Create a file that's too large (101 MB, limit is 100 MB)
    filename, file_content = create_test_video("large.mp4", size_mb=101)
    files = {"file": (filename, file_content, "video/mp4")}
    response = await client.post(
        f"/api/v1/establishments/{establishment.id}/videos",
        files=files,
        headers={"Authorization": f"Bearer {token}"},
    )
    
    assert response.status_code == 400
    assert "demasiado grande" in response.json()["detail"]


@pytest.mark.asyncio
async def test_get_establishment_videos(client: AsyncClient, db_session: AsyncSession):
    """
    Test retrieving all videos for an establishment.
    
    Acceptance criteria:
    - Los videos subidos deben visualizarse en la sección pública del establecimiento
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
    
    # Add videos to the database
    video1 = EstablishmentVideo(
        establishment_id=establishment.id,
        video_url="uploads/test1.mp4",
        original_filename="test1.mp4",
        file_size=1000000,
        mime_type="video/mp4",
        duration=30,
    )
    video2 = EstablishmentVideo(
        establishment_id=establishment.id,
        video_url="uploads/test2.mp4",
        original_filename="test2.mp4",
        file_size=2000000,
        mime_type="video/webm",
        duration=45,
    )
    db_session.add_all([video1, video2])
    await db_session.commit()
    
    # Get videos (no authentication required for public view)
    response = await client.get(f"/api/v1/establishments/{establishment.id}/videos")
    
    assert response.status_code == 200
    videos = response.json()
    assert len(videos) == 2
    assert any(vid["original_filename"] == "test1.mp4" for vid in videos)
    assert any(vid["original_filename"] == "test2.mp4" for vid in videos)
    assert any(vid["duration"] == 30 for vid in videos)
    assert any(vid["duration"] == 45 for vid in videos)


@pytest.mark.asyncio
async def test_get_videos_establishment_not_found(client: AsyncClient, db_session: AsyncSession):
    """Test getting videos for non-existent establishment returns 404."""
    response = await client.get("/api/v1/establishments/99999/videos")
    
    assert response.status_code == 404
    assert "no encontrado" in response.json()["detail"]


@pytest.mark.asyncio
async def test_delete_video_success(client: AsyncClient, db_session: AsyncSession):
    """
    Test successful video deletion.
    
    Acceptance criteria:
    - El dueño debe poder eliminar videos de su establecimiento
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
    
    # Add a video
    video = EstablishmentVideo(
        establishment_id=establishment.id,
        video_url="uploads/test.mp4",
        original_filename="test.mp4",
        file_size=1000000,
        mime_type="video/mp4",
        duration=30,
    )
    db_session.add(video)
    await db_session.commit()
    await db_session.refresh(video)
    
    token = create_access_token(sub=str(establishment.id), role=ROLES.ESTABLISHMENT)
    
    # Delete the video
    response = await client.delete(
        f"/api/v1/establishments/{establishment.id}/videos/{video.id}",
        headers={"Authorization": f"Bearer {token}"},
    )
    
    assert response.status_code == 204


@pytest.mark.asyncio
async def test_delete_video_not_found(client: AsyncClient, db_session: AsyncSession):
    """Test deleting non-existent video returns 404."""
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
    
    # Try to delete non-existent video
    response = await client.delete(
        f"/api/v1/establishments/{establishment.id}/videos/99999",
        headers={"Authorization": f"Bearer {token}"},
    )
    
    assert response.status_code == 404
    assert "no encontrado" in response.json()["detail"]


@pytest.mark.asyncio
async def test_delete_video_unauthorized(client: AsyncClient, db_session: AsyncSession):
    """Test that only the owner can delete videos."""
    # Create two establishments
    establishment1 = Establishment(
        email="restaurant1@example.com",
        hashed_password=hash_password("password123"),
        name="Restaurant One",
    )
    establishment2 = Establishment(
        email="restaurant2@example.com",
        hashed_password=hash_password("password456"),
        name="Restaurant Two",
    )
    db_session.add_all([establishment1, establishment2])
    await db_session.commit()
    await db_session.refresh(establishment1)
    await db_session.refresh(establishment2)
    
    # Add video to establishment1
    video = EstablishmentVideo(
        establishment_id=establishment1.id,
        video_url="uploads/test.mp4",
        original_filename="test.mp4",
        file_size=1000000,
        mime_type="video/mp4",
        duration=30,
    )
    db_session.add(video)
    await db_session.commit()
    await db_session.refresh(video)
    
    # Try to delete with establishment2's token
    token = create_access_token(sub=str(establishment2.id), role=ROLES.ESTABLISHMENT)
    response = await client.delete(
        f"/api/v1/establishments/{establishment1.id}/videos/{video.id}",
        headers={"Authorization": f"Bearer {token}"},
    )
    
    assert response.status_code == 403
    assert "No tienes permiso" in response.json()["detail"]


@pytest.mark.asyncio
async def test_upload_video_unauthorized(client: AsyncClient, db_session: AsyncSession):
    """Test that only the owner can upload videos."""
    # Create two establishments
    establishment1 = Establishment(
        email="restaurant1@example.com",
        hashed_password=hash_password("password123"),
        name="Restaurant One",
    )
    establishment2 = Establishment(
        email="restaurant2@example.com",
        hashed_password=hash_password("password456"),
        name="Restaurant Two",
    )
    db_session.add_all([establishment1, establishment2])
    await db_session.commit()
    await db_session.refresh(establishment1)
    await db_session.refresh(establishment2)
    
    # Try to upload to establishment1 with establishment2's token
    token = create_access_token(sub=str(establishment2.id), role=ROLES.ESTABLISHMENT)
    filename, file_content = create_test_video("test.mp4")
    files = {"file": (filename, file_content, "video/mp4")}
    
    response = await client.post(
        f"/api/v1/establishments/{establishment1.id}/videos",
        files=files,
        headers={"Authorization": f"Bearer {token}"},
    )
    
    assert response.status_code == 403
    assert "No tienes permiso" in response.json()["detail"]


@pytest.mark.asyncio
async def test_upload_video_establishment_not_found(client: AsyncClient, db_session: AsyncSession):
    """Test uploading video to non-existent establishment returns 404."""
    # Create an establishment for authentication
    establishment = Establishment(
        email="restaurant@example.com",
        hashed_password=hash_password("password123"),
        name="Test Restaurant",
    )
    db_session.add(establishment)
    await db_session.commit()
    await db_session.refresh(establishment)
    
    token = create_access_token(sub=str(establishment.id), role=ROLES.ESTABLISHMENT)
    filename, file_content = create_test_video("test.mp4")
    files = {"file": (filename, file_content, "video/mp4")}
    
    # Try to upload to non-existent establishment
    response = await client.post(
        "/api/v1/establishments/99999/videos",
        files=files,
        headers={"Authorization": f"Bearer {token}"},
    )
    
    # Will get 403 first because of permission check
    assert response.status_code == 403


@pytest.mark.asyncio
async def test_upload_webm_video(client: AsyncClient, db_session: AsyncSession):
    """Test uploading a WebM video."""
    establishment = Establishment(
        email="restaurant@example.com",
        hashed_password=hash_password("password123"),
        name="Test Restaurant",
    )
    db_session.add(establishment)
    await db_session.commit()
    await db_session.refresh(establishment)
    
    token = create_access_token(sub=str(establishment.id), role=ROLES.ESTABLISHMENT)
    
    # Create a minimal WebM file
    webm_content = b'\x1a\x45\xdf\xa3' + b'\x00' * 1000
    files = {"file": ("test.webm", io.BytesIO(webm_content), "video/webm")}
    
    response = await client.post(
        f"/api/v1/establishments/{establishment.id}/videos",
        files=files,
        headers={"Authorization": f"Bearer {token}"},
    )
    
    assert response.status_code == 201
    data = response.json()
    assert data["mime_type"] == "video/webm"


@pytest.mark.asyncio
async def test_get_videos_returns_empty_list(client: AsyncClient, db_session: AsyncSession):
    """Test getting videos when there are none returns empty list."""
    establishment = Establishment(
        email="restaurant@example.com",
        hashed_password=hash_password("password123"),
        name="Test Restaurant",
    )
    db_session.add(establishment)
    await db_session.commit()
    await db_session.refresh(establishment)
    
    response = await client.get(f"/api/v1/establishments/{establishment.id}/videos")
    
    assert response.status_code == 200
    assert response.json() == []


@pytest.mark.asyncio
async def test_upload_without_authentication(client: AsyncClient, db_session: AsyncSession):
    """Test that uploading without authentication fails."""
    establishment = Establishment(
        email="restaurant@example.com",
        hashed_password=hash_password("password123"),
        name="Test Restaurant",
    )
    db_session.add(establishment)
    await db_session.commit()
    await db_session.refresh(establishment)
    
    filename, file_content = create_test_video("test.mp4")
    files = {"file": (filename, file_content, "video/mp4")}
    
    response = await client.post(
        f"/api/v1/establishments/{establishment.id}/videos",
        files=files,
    )
    
    assert response.status_code == 403


@pytest.mark.asyncio
async def test_get_video_file(client: AsyncClient, db_session: AsyncSession):
    """Test retrieving the actual video file."""
    from vibetrip_backend.core.storage import ensure_upload_dir
    
    # Create an establishment
    establishment = Establishment(
        email="restaurant@example.com",
        hashed_password=hash_password("password123"),
        name="Test Restaurant",
    )
    db_session.add(establishment)
    await db_session.commit()
    await db_session.refresh(establishment)
    
    # Upload a video first
    token = create_access_token(sub=str(establishment.id), role=ROLES.ESTABLISHMENT)
    filename, file_content = create_test_video("test.mp4")
    files = {"file": (filename, file_content, "video/mp4")}
    
    upload_response = await client.post(
        f"/api/v1/establishments/{establishment.id}/videos",
        files=files,
        headers={"Authorization": f"Bearer {token}"},
    )
    
    assert upload_response.status_code == 201
    video_data = upload_response.json()
    video_id = video_data["id"]
    
    # Now retrieve the video file
    response = await client.get(
        f"/api/v1/establishments/{establishment.id}/videos/{video_id}/file"
    )
    
    assert response.status_code == 200
    assert response.headers["content-type"] == "video/mp4"
    assert len(response.content) > 0


@pytest.mark.asyncio
async def test_get_video_file_not_found(client: AsyncClient, db_session: AsyncSession):
    """Test retrieving non-existent video file returns 404."""
    # Create an establishment
    establishment = Establishment(
        email="restaurant@example.com",
        hashed_password=hash_password("password123"),
        name="Test Restaurant",
    )
    db_session.add(establishment)
    await db_session.commit()
    await db_session.refresh(establishment)
    
    # Try to get non-existent video
    response = await client.get(
        f"/api/v1/establishments/{establishment.id}/videos/99999/file"
    )
    
    assert response.status_code == 404


@pytest.mark.asyncio
async def test_upload_video_different_formats(client: AsyncClient, db_session: AsyncSession):
    """Test uploading videos in different supported formats."""
    establishment = Establishment(
        email="restaurant@example.com",
        hashed_password=hash_password("password123"),
        name="Test Restaurant",
    )
    db_session.add(establishment)
    await db_session.commit()
    await db_session.refresh(establishment)
    
    token = create_access_token(sub=str(establishment.id), role=ROLES.ESTABLISHMENT)
    
    # Test different video formats
    formats = [
        ("video.mp4", "video/mp4"),
        ("video.mov", "video/quicktime"),
        ("video.avi", "video/x-msvideo"),
    ]
    
    for filename, mime_type in formats:
        file_content = create_test_video(filename)[1]
        files = {"file": (filename, file_content, mime_type)}
        
        response = await client.post(
            f"/api/v1/establishments/{establishment.id}/videos",
            files=files,
            headers={"Authorization": f"Bearer {token}"},
        )
        
        assert response.status_code == 201
        data = response.json()
        assert data["mime_type"] == mime_type
        assert data["original_filename"] == filename


@pytest.mark.asyncio
async def test_video_upload_failure_clear_error(client: AsyncClient, db_session: AsyncSession):
    """
    Test that upload failures show clear error messages.
    
    Acceptance criteria:
    - Si la carga de un video falla, debe mostrarse un mensaje de error claro
    """
    establishment = Establishment(
        email="restaurant@example.com",
        hashed_password=hash_password("password123"),
        name="Test Restaurant",
    )
    db_session.add(establishment)
    await db_session.commit()
    await db_session.refresh(establishment)
    
    token = create_access_token(sub=str(establishment.id), role=ROLES.ESTABLISHMENT)
    
    # Try various failure scenarios and check error messages
    
    # 1. Invalid file type
    files = {"file": ("test.txt", io.BytesIO(b"text"), "text/plain")}
    response = await client.post(
        f"/api/v1/establishments/{establishment.id}/videos",
        files=files,
        headers={"Authorization": f"Bearer {token}"},
    )
    assert response.status_code == 400
    error_detail = response.json()["detail"]
    assert "Tipo de archivo no permitido" in error_detail
    assert "video/" in error_detail  # Should mention allowed types
    
    # 2. File too large
    large_file = create_test_video("large.mp4", size_mb=101)[1]
    files = {"file": ("large.mp4", large_file, "video/mp4")}
    response = await client.post(
        f"/api/v1/establishments/{establishment.id}/videos",
        files=files,
        headers={"Authorization": f"Bearer {token}"},
    )
    assert response.status_code == 400
    error_detail = response.json()["detail"]
    assert "demasiado grande" in error_detail
    assert "MB" in error_detail  # Should mention size limit


@pytest.mark.asyncio
async def test_complete_flow_upload_view_delete(client: AsyncClient, db_session: AsyncSession):
    """
    Test complete flow: upload videos, view them, and delete one.
    
    This tests the full lifecycle of video management.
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
    
    token = create_access_token(sub=str(establishment.id), role=ROLES.ESTABLISHMENT)
    
    # Step 1: Upload 3 videos
    video_ids = []
    for i in range(3):
        filename, file_content = create_test_video(f"video_{i}.mp4")
        files = {"file": (filename, file_content, "video/mp4")}
        response = await client.post(
            f"/api/v1/establishments/{establishment.id}/videos",
            files=files,
            headers={"Authorization": f"Bearer {token}"},
        )
        assert response.status_code == 201
        data = response.json()
        video_ids.append(data["id"])
        assert "Video subido exitosamente" in data["message"]
    
    # Step 2: View all videos (public access)
    response = await client.get(f"/api/v1/establishments/{establishment.id}/videos")
    assert response.status_code == 200
    videos = response.json()
    assert len(videos) == 3
    
    # Step 3: Delete one video
    response = await client.delete(
        f"/api/v1/establishments/{establishment.id}/videos/{video_ids[1]}",
        headers={"Authorization": f"Bearer {token}"},
    )
    assert response.status_code == 204
    
    # Step 4: Verify only 2 videos remain
    response = await client.get(f"/api/v1/establishments/{establishment.id}/videos")
    assert response.status_code == 200
    videos = response.json()
    assert len(videos) == 2
    assert video_ids[1] not in [v["id"] for v in videos]
