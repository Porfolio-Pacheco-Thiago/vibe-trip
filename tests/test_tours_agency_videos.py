"""Tests for tours agency video upload functionality."""

import io

import pytest
import pytest_asyncio
from httpx import AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession

from vibetrip_backend.core.roles import ROLES
from vibetrip_backend.core.security import create_access_token, hash_password
from vibetrip_backend.core.storage import MAX_VIDEOS_PER_ESTABLISHMENT
from vibetrip_backend.models.owner import Owner
from vibetrip_backend.models.tours_agency import ToursAgency


def create_test_video(filename: str = "test.mp4", size: int = 1024) -> tuple:
    """Create a test video file."""
    # Create a minimal MP4 header
    content = b'\x00\x00\x00\x18ftypmp42\x00\x00\x00\x00mp42isom' + b'\x00' * size
    return filename, io.BytesIO(content)


@pytest_asyncio.fixture
async def owner_with_tours_agency(client: AsyncClient, db_session: AsyncSession):
    """Create an owner with a tours agency and return auth token."""
    owner = Owner(
        email="owner@example.com",
        hashed_password=hash_password("password123!"),
        name="Test Owner",
        is_verified=True,
    )
    db_session.add(owner)
    await db_session.commit()
    await db_session.refresh(owner)
    
    tours_agency = ToursAgency(
        owner_id=owner.id,
        title="Test Tours Agency",
        description="A great tours agency",
        contact_email="agency@example.com",
        country="Argentina",
        locality="Buenos Aires",
        place_id="ChIJvQz5TjvKvJURh47oiC6Bs6A",
        postal_code="C1426",
        additional_info="Floor 2",
        formatted_address="Av. Santa Fe 1860, Buenos Aires",
        latitude=-34.5956,
        longitude=-58.3964,
    )
    db_session.add(tours_agency)
    await db_session.commit()
    await db_session.refresh(tours_agency)
    
    # Create access token
    token = create_access_token(sub=str(owner.id), role=ROLES.OWNER)
    
    return {"owner": owner, "tours_agency": tours_agency, "token": token}


@pytest.mark.asyncio
async def test_upload_tours_agency_video_success(
    client: AsyncClient, owner_with_tours_agency, db_session: AsyncSession
):
    """Test successful video upload to tours agency."""
    tours_agency = owner_with_tours_agency["tours_agency"]
    token = owner_with_tours_agency["token"]
    
    filename, file_content = create_test_video("test_video.mp4")
    files = {"file": (filename, file_content, "video/mp4")}
    
    response = await client.post(
        f"/api/v1/tours-agencies/{tours_agency.id}/videos",
        files=files,
        headers={"Authorization": f"Bearer {token}"},
    )
    
    assert response.status_code == 201
    data = response.json()
    assert data["tours_agency_id"] == tours_agency.id
    assert data["original_filename"] == filename
    assert data["mime_type"] == "video/mp4"
    assert data["file_size"] > 0
    assert "duration" in data
    assert data["message"] == "Video subido exitosamente"


@pytest.mark.asyncio
async def test_upload_tours_agency_video_unauthorized(
    client: AsyncClient, owner_with_tours_agency, db_session: AsyncSession
):
    """Test that uploading video without authentication fails."""
    tours_agency = owner_with_tours_agency["tours_agency"]
    
    filename, file_content = create_test_video("test_video.mp4")
    files = {"file": (filename, file_content, "video/mp4")}
    
    response = await client.post(
        f"/api/v1/tours-agencies/{tours_agency.id}/videos",
        files=files,
    )
    
    assert response.status_code in [401, 403]


@pytest.mark.asyncio
async def test_upload_tours_agency_video_wrong_owner(
    client: AsyncClient, owner_with_tours_agency, db_session: AsyncSession
):
    """Test that uploading video to another owner's tours agency fails."""
    tours_agency = owner_with_tours_agency["tours_agency"]
    
    # Create another owner
    other_owner = Owner(
        email="other@example.com",
        hashed_password=hash_password("password123!"),
        name="Other Owner",
        is_verified=True,
    )
    db_session.add(other_owner)
    await db_session.commit()
    
    # Create access token for other owner
    other_token = create_access_token(sub=str(other_owner.id), role=ROLES.OWNER)
    
    filename, file_content = create_test_video("test_video.mp4")
    files = {"file": (filename, file_content, "video/mp4")}
    
    response = await client.post(
        f"/api/v1/tours-agencies/{tours_agency.id}/videos",
        files=files,
        headers={"Authorization": f"Bearer {other_token}"},
    )
    
    assert response.status_code == 403


@pytest.mark.asyncio
async def test_upload_tours_agency_video_nonexistent(
    client: AsyncClient, owner_with_tours_agency
):
    """Test that uploading video to nonexistent tours agency fails."""
    token = owner_with_tours_agency["token"]
    
    filename, file_content = create_test_video("test_video.mp4")
    files = {"file": (filename, file_content, "video/mp4")}
    
    response = await client.post(
        "/api/v1/tours-agencies/999999/videos",
        files=files,
        headers={"Authorization": f"Bearer {token}"},
    )
    
    assert response.status_code == 404


@pytest.mark.asyncio
async def test_get_tours_agency_videos(
    client: AsyncClient, owner_with_tours_agency, db_session: AsyncSession
):
    """Test retrieving all videos for a tours agency."""
    tours_agency = owner_with_tours_agency["tours_agency"]
    token = owner_with_tours_agency["token"]
    
    # Upload two videos
    for i in range(2):
        filename, file_content = create_test_video(f"test_video_{i}.mp4")
        files = {"file": (filename, file_content, "video/mp4")}
        await client.post(
            f"/api/v1/tours-agencies/{tours_agency.id}/videos",
            files=files,
            headers={"Authorization": f"Bearer {token}"},
        )
    
    # Get all videos
    response = await client.get(f"/api/v1/tours-agencies/{tours_agency.id}/videos")
    
    assert response.status_code == 200
    data = response.json()
    assert len(data) == 2
    assert all(vid["tours_agency_id"] == tours_agency.id for vid in data)


@pytest.mark.asyncio
async def test_delete_tours_agency_video(
    client: AsyncClient, owner_with_tours_agency, db_session: AsyncSession
):
    """Test deleting a tours agency video."""
    tours_agency = owner_with_tours_agency["tours_agency"]
    token = owner_with_tours_agency["token"]
    
    # Upload a video
    filename, file_content = create_test_video("test_video.mp4")
    files = {"file": (filename, file_content, "video/mp4")}
    upload_response = await client.post(
        f"/api/v1/tours-agencies/{tours_agency.id}/videos",
        files=files,
        headers={"Authorization": f"Bearer {token}"},
    )
    video_id = upload_response.json()["id"]
    
    # Delete the video
    response = await client.delete(
        f"/api/v1/tours-agencies/{tours_agency.id}/videos/{video_id}",
        headers={"Authorization": f"Bearer {token}"},
    )
    
    assert response.status_code == 204
    
    # Verify video is deleted
    get_response = await client.get(f"/api/v1/tours-agencies/{tours_agency.id}/videos")
    assert len(get_response.json()) == 0


@pytest.mark.asyncio
async def test_delete_tours_agency_video_wrong_owner(
    client: AsyncClient, owner_with_tours_agency, db_session: AsyncSession
):
    """Test that deleting another owner's tours agency video fails."""
    tours_agency = owner_with_tours_agency["tours_agency"]
    token = owner_with_tours_agency["token"]
    
    # Upload a video
    filename, file_content = create_test_video("test_video.mp4")
    files = {"file": (filename, file_content, "video/mp4")}
    upload_response = await client.post(
        f"/api/v1/tours-agencies/{tours_agency.id}/videos",
        files=files,
        headers={"Authorization": f"Bearer {token}"},
    )
    video_id = upload_response.json()["id"]
    
    # Create another owner
    other_owner = Owner(
        email="other@example.com",
        hashed_password=hash_password("password123!"),
        name="Other Owner",
        is_verified=True,
    )
    db_session.add(other_owner)
    await db_session.commit()
    
    # Try to delete with other owner's token
    other_token = create_access_token(sub=str(other_owner.id), role=ROLES.OWNER)
    response = await client.delete(
        f"/api/v1/tours-agencies/{tours_agency.id}/videos/{video_id}",
        headers={"Authorization": f"Bearer {other_token}"},
    )
    
    assert response.status_code == 403


@pytest.mark.asyncio
async def test_upload_tours_agency_video_limit(
    client: AsyncClient, owner_with_tours_agency, db_session: AsyncSession
):
    """Test that video upload limit is enforced."""
    tours_agency = owner_with_tours_agency["tours_agency"]
    token = owner_with_tours_agency["token"]
    
    # Upload MAX_VIDEOS_PER_ESTABLISHMENT videos
    for i in range(MAX_VIDEOS_PER_ESTABLISHMENT):
        filename, file_content = create_test_video(f"test_video_{i}.mp4")
        files = {"file": (filename, file_content, "video/mp4")}
        response = await client.post(
            f"/api/v1/tours-agencies/{tours_agency.id}/videos",
            files=files,
            headers={"Authorization": f"Bearer {token}"},
        )
        assert response.status_code == 201
    
    # Try to upload one more
    filename, file_content = create_test_video("extra_video.mp4")
    files = {"file": (filename, file_content, "video/mp4")}
    response = await client.post(
        f"/api/v1/tours-agencies/{tours_agency.id}/videos",
        files=files,
        headers={"Authorization": f"Bearer {token}"},
    )
    
    assert response.status_code == 400
    assert "límite máximo" in response.json()["detail"].lower()
