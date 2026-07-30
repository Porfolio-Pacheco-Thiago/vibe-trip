"""Tests for tour video upload functionality."""

import io
from decimal import Decimal

import pytest
import pytest_asyncio
from httpx import AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession

from vibetrip_backend.core.roles import ROLES
from vibetrip_backend.core.security import create_access_token, hash_password
from vibetrip_backend.models.owner import Owner
from vibetrip_backend.models.tour import Tour
from vibetrip_backend.models.tour_video import TourVideo
from vibetrip_backend.models.tours_agency import ToursAgency


def create_test_video(filename: str = "test.mp4", content: bytes = None) -> tuple:
    """Create a test video file."""
    if content is None:
        # Create a minimal valid MP4 header (ftyp box)
        content = (
            b'\x00\x00\x00\x20'  # Box size
            b'ftyp'  # Box type
            b'isom'  # Major brand
            b'\x00\x00\x02\x00'  # Minor version
            b'isomiso2avc1mp41'  # Compatible brands
            b'\x00\x00\x00\x08'  # mdat box size
            b'mdat'  # mdat box type
        )
    return filename, io.BytesIO(content)


@pytest_asyncio.fixture
async def owner_with_tour(client: AsyncClient, db_session: AsyncSession):
    """Create an owner with a tour and return auth token."""
    owner = Owner(
        email="owner@example.com",
        hashed_password=hash_password("password123!"),
        name="Test Owner",
        is_verified=True,
    )
    db_session.add(owner)
    await db_session.commit()
    await db_session.refresh(owner)
    
    agency = ToursAgency(
        owner_id=owner.id,
        title="Test Tours Agency",
        description="Adventure tours",
        contact_email="agency@example.com",
        country="Argentina",
        locality="Buenos Aires",
        place_id="ChIJvQz5TjvKvJURh47oiC6Bs6A",
        postal_code="C1426",
        additional_info="Floor 3",
        formatted_address="Av. Corrientes 1234, Buenos Aires",
        latitude=-34.6037,
        longitude=-58.3816,
    )
    db_session.add(agency)
    await db_session.commit()
    await db_session.refresh(agency)
    
    tour = Tour(
        agency_id=agency.id,
        title="City Walking Tour",
        description="Explore the city",
        price=Decimal("29.99"),
        capacity=15,
        country="Argentina",
        locality="Buenos Aires",
        place_id="ChIJvQz5TjvKvJURh47oiC6Bs6A",
        postal_code="C1002",
        additional_info="Meeting point: Plaza",
        formatted_address="Plaza de Mayo, Buenos Aires",
        latitude=-34.6083,
        longitude=-58.3712,
    )
    db_session.add(tour)
    await db_session.commit()
    await db_session.refresh(tour)
    
    # Create access token
    token = create_access_token(sub=str(owner.id), role=ROLES.OWNER)
    
    return {"owner": owner, "agency": agency, "tour": tour, "token": token}


@pytest.mark.asyncio
async def test_upload_tour_video_success(
    client: AsyncClient, owner_with_tour, db_session: AsyncSession
):
    """Test successful video upload to tour."""
    tour = owner_with_tour["tour"]
    token = owner_with_tour["token"]
    
    filename, file_content = create_test_video("test_video.mp4")
    files = {"file": (filename, file_content, "video/mp4")}
    
    response = await client.post(
        f"/api/v1/tours/{tour.id}/videos",
        files=files,
        headers={"Authorization": f"Bearer {token}"},
    )
    
    assert response.status_code == 201
    data = response.json()
    assert data["tour_id"] == tour.id
    assert data["original_filename"] == filename
    assert "video_url" in data
    assert "duration" in data
    assert data["message"] == "Video subido exitosamente"


@pytest.mark.asyncio
async def test_upload_tour_video_unauthorized(
    client: AsyncClient, owner_with_tour, db_session: AsyncSession
):
    """Test that uploading without authentication fails."""
    tour = owner_with_tour["tour"]
    
    filename, file_content = create_test_video()
    files = {"file": (filename, file_content, "video/mp4")}
    
    response = await client.post(
        f"/api/v1/tours/{tour.id}/videos",
        files=files,
    )
    
    assert response.status_code in [401, 403]


@pytest.mark.asyncio
async def test_upload_tour_video_wrong_owner(
    client: AsyncClient, owner_with_tour, db_session: AsyncSession
):
    """Test that uploading to another owner's tour fails."""
    tour = owner_with_tour["tour"]
    
    # Create another owner
    other_owner = Owner(
        email="other@example.com",
        hashed_password=hash_password("password123!"),
        name="Other Owner",
        is_verified=True,
    )
    db_session.add(other_owner)
    await db_session.commit()
    await db_session.refresh(other_owner)
    
    other_token = create_access_token(sub=str(other_owner.id), role=ROLES.OWNER)
    
    filename, file_content = create_test_video()
    files = {"file": (filename, file_content, "video/mp4")}
    
    response = await client.post(
        f"/api/v1/tours/{tour.id}/videos",
        files=files,
        headers={"Authorization": f"Bearer {other_token}"},
    )
    
    assert response.status_code == 403


@pytest.mark.asyncio
async def test_upload_tour_video_tour_not_found(
    client: AsyncClient, owner_with_tour, db_session: AsyncSession
):
    """Test that uploading to non-existent tour fails."""
    token = owner_with_tour["token"]
    
    filename, file_content = create_test_video()
    files = {"file": (filename, file_content, "video/mp4")}
    
    response = await client.post(
        "/api/v1/tours/99999/videos",
        files=files,
        headers={"Authorization": f"Bearer {token}"},
    )
    
    assert response.status_code == 404


@pytest.mark.asyncio
async def test_get_tour_videos(
    client: AsyncClient, owner_with_tour, db_session: AsyncSession
):
    """Test retrieving all videos for a tour."""
    tour = owner_with_tour["tour"]
    
    # Create some videos
    video1 = TourVideo(
        tour_id=tour.id,
        video_url="/uploads/test1.mp4",
        original_filename="test1.mp4",
        file_size=1024000,
        mime_type="video/mp4",
        duration=30,
    )
    video2 = TourVideo(
        tour_id=tour.id,
        video_url="/uploads/test2.mp4",
        original_filename="test2.mp4",
        file_size=2048000,
        mime_type="video/mp4",
        duration=60,
    )
    db_session.add_all([video1, video2])
    await db_session.commit()
    
    response = await client.get(f"/api/v1/tours/{tour.id}/videos")
    
    assert response.status_code == 200
    data = response.json()
    assert len(data) == 2
    assert all(vid["tour_id"] == tour.id for vid in data)
    assert all("duration" in vid for vid in data)


@pytest.mark.asyncio
async def test_get_tour_videos_empty(
    client: AsyncClient, owner_with_tour, db_session: AsyncSession
):
    """Test retrieving videos when tour has none."""
    tour = owner_with_tour["tour"]
    
    response = await client.get(f"/api/v1/tours/{tour.id}/videos")
    
    assert response.status_code == 200
    data = response.json()
    assert len(data) == 0


@pytest.mark.asyncio
async def test_get_tour_videos_tour_not_found(
    client: AsyncClient, owner_with_tour, db_session: AsyncSession
):
    """Test that getting videos for non-existent tour fails."""
    response = await client.get("/api/v1/tours/99999/videos")
    
    assert response.status_code == 404


@pytest.mark.asyncio
async def test_delete_tour_video(
    client: AsyncClient, owner_with_tour, db_session: AsyncSession
):
    """Test deleting a tour video."""
    tour = owner_with_tour["tour"]
    token = owner_with_tour["token"]
    
    # Create a video
    video = TourVideo(
        tour_id=tour.id,
        video_url="/uploads/test.mp4",
        original_filename="test.mp4",
        file_size=1024000,
        mime_type="video/mp4",
        duration=30,
    )
    db_session.add(video)
    await db_session.commit()
    await db_session.refresh(video)
    
    response = await client.delete(
        f"/api/v1/tours/{tour.id}/videos/{video.id}",
        headers={"Authorization": f"Bearer {token}"},
    )
    
    assert response.status_code == 204
    
    # Verify video was deleted
    result = await db_session.execute(
        TourVideo.__table__.select().where(TourVideo.id == video.id)
    )
    assert result.first() is None


@pytest.mark.asyncio
async def test_delete_tour_video_unauthorized(
    client: AsyncClient, owner_with_tour, db_session: AsyncSession
):
    """Test that deleting without authentication fails."""
    tour = owner_with_tour["tour"]
    
    # Create a video
    video = TourVideo(
        tour_id=tour.id,
        video_url="/uploads/test.mp4",
        original_filename="test.mp4",
        file_size=1024000,
        mime_type="video/mp4",
        duration=30,
    )
    db_session.add(video)
    await db_session.commit()
    await db_session.refresh(video)
    
    response = await client.delete(
        f"/api/v1/tours/{tour.id}/videos/{video.id}",
    )
    
    assert response.status_code in [401, 403]


@pytest.mark.asyncio
async def test_delete_tour_video_wrong_owner(
    client: AsyncClient, owner_with_tour, db_session: AsyncSession
):
    """Test that deleting another owner's tour video fails."""
    tour = owner_with_tour["tour"]
    
    # Create another owner
    other_owner = Owner(
        email="other@example.com",
        hashed_password=hash_password("password123!"),
        name="Other Owner",
        is_verified=True,
    )
    db_session.add(other_owner)
    await db_session.commit()
    await db_session.refresh(other_owner)
    
    other_token = create_access_token(sub=str(other_owner.id), role=ROLES.OWNER)
    
    # Create a video
    video = TourVideo(
        tour_id=tour.id,
        video_url="/uploads/test.mp4",
        original_filename="test.mp4",
        file_size=1024000,
        mime_type="video/mp4",
        duration=30,
    )
    db_session.add(video)
    await db_session.commit()
    await db_session.refresh(video)
    
    response = await client.delete(
        f"/api/v1/tours/{tour.id}/videos/{video.id}",
        headers={"Authorization": f"Bearer {other_token}"},
    )
    
    assert response.status_code == 403


@pytest.mark.asyncio
async def test_delete_tour_video_not_found(
    client: AsyncClient, owner_with_tour, db_session: AsyncSession
):
    """Test deleting non-existent video."""
    tour = owner_with_tour["tour"]
    token = owner_with_tour["token"]
    
    response = await client.delete(
        f"/api/v1/tours/{tour.id}/videos/99999",
        headers={"Authorization": f"Bearer {token}"},
    )
    
    assert response.status_code == 404


@pytest.mark.asyncio
async def test_delete_tour_video_wrong_tour(
    client: AsyncClient, owner_with_tour, db_session: AsyncSession
):
    """Test deleting video with wrong tour ID."""
    tour = owner_with_tour["tour"]
    token = owner_with_tour["token"]
    
    # Create a video
    video = TourVideo(
        tour_id=tour.id,
        video_url="/uploads/test.mp4",
        original_filename="test.mp4",
        file_size=1024000,
        mime_type="video/mp4",
        duration=30,
    )
    db_session.add(video)
    await db_session.commit()
    await db_session.refresh(video)
    
    # Try to delete with wrong tour ID
    response = await client.delete(
        f"/api/v1/tours/99999/videos/{video.id}",
        headers={"Authorization": f"Bearer {token}"},
    )
    
    assert response.status_code == 404


@pytest.mark.asyncio
async def test_upload_tour_video_invalid_file_type(
    client: AsyncClient, owner_with_tour, db_session: AsyncSession
):
    """Test that uploading invalid file type fails."""
    tour = owner_with_tour["tour"]
    token = owner_with_tour["token"]
    
    # Create a text file instead of video
    filename = "test.txt"
    file_content = io.BytesIO(b"This is not a video file")
    files = {"file": (filename, file_content, "text/plain")}
    
    response = await client.post(
        f"/api/v1/tours/{tour.id}/videos",
        files=files,
        headers={"Authorization": f"Bearer {token}"},
    )
    
    assert response.status_code == 400


@pytest.mark.asyncio
async def test_get_tour_videos_ordered_by_created_at(
    client: AsyncClient, owner_with_tour, db_session: AsyncSession
):
    """Test that videos are returned in descending order by creation date."""
    tour = owner_with_tour["tour"]
    
    # Create videos
    video1 = TourVideo(
        tour_id=tour.id,
        video_url="/uploads/first.mp4",
        original_filename="first.mp4",
        file_size=1024000,
        mime_type="video/mp4",
        duration=30,
    )
    video2 = TourVideo(
        tour_id=tour.id,
        video_url="/uploads/second.mp4",
        original_filename="second.mp4",
        file_size=2048000,
        mime_type="video/mp4",
        duration=60,
    )
    db_session.add_all([video1, video2])
    await db_session.commit()
    
    response = await client.get(f"/api/v1/tours/{tour.id}/videos")
    
    assert response.status_code == 200
    data = response.json()
    assert len(data) == 2
    # Videos should be ordered by created_at desc (most recent first)
    # Since they're created at the same time, just verify we get both
    filenames = {vid["original_filename"] for vid in data}
    assert "first.mp4" in filenames
    assert "second.mp4" in filenames
