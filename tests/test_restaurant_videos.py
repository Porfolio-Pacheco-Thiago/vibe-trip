"""Tests for restaurant video upload functionality."""

import io

import pytest
import pytest_asyncio
from httpx import AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession

from vibetrip_backend.core.roles import ROLES
from vibetrip_backend.core.security import create_access_token, hash_password
from vibetrip_backend.core.storage import MAX_VIDEOS_PER_ESTABLISHMENT
from vibetrip_backend.models.owner import Owner
from vibetrip_backend.models.restaurant import Restaurant


def create_test_video(filename: str = "test.mp4", size: int = 1024) -> tuple:
    """Create a test video file."""
    # Create a minimal MP4 header
    content = b'\x00\x00\x00\x18ftypmp42\x00\x00\x00\x00mp42isom' + b'\x00' * size
    return filename, io.BytesIO(content)


@pytest_asyncio.fixture
async def owner_with_restaurant(client: AsyncClient, db_session: AsyncSession):
    """Create an owner with a restaurant and return auth token."""
    owner = Owner(
        email="owner@example.com",
        hashed_password=hash_password("password123!"),
        name="Test Owner",
        is_verified=True,
    )
    db_session.add(owner)
    await db_session.commit()
    await db_session.refresh(owner)
    
    restaurant = Restaurant(
        owner_id=owner.id,
        title="Test Restaurant",
        description="A great place",
        capacity=50,
        contact_email="restaurant@example.com",
        country="Argentina",
        locality="Buenos Aires",
        place_id="ChIJvQz5TjvKvJURh47oiC6Bs6A",
        postal_code="C1426",
        additional_info="Floor 2",
        formatted_address="Av. Santa Fe 1860, Buenos Aires",
        latitude=-34.5956,
        longitude=-58.3964,
    )
    db_session.add(restaurant)
    await db_session.commit()
    await db_session.refresh(restaurant)
    
    # Create access token
    token = create_access_token(sub=str(owner.id), role=ROLES.OWNER)
    
    return {"owner": owner, "restaurant": restaurant, "token": token}


@pytest.mark.asyncio
async def test_upload_restaurant_video_success(
    client: AsyncClient, owner_with_restaurant, db_session: AsyncSession
):
    """Test successful video upload to restaurant."""
    restaurant = owner_with_restaurant["restaurant"]
    token = owner_with_restaurant["token"]
    
    filename, file_content = create_test_video("test_video.mp4")
    files = {"file": (filename, file_content, "video/mp4")}
    
    response = await client.post(
        f"/api/v1/restaurants/{restaurant.id}/videos",
        files=files,
        headers={"Authorization": f"Bearer {token}"},
    )
    
    assert response.status_code == 201
    data = response.json()
    assert data["restaurant_id"] == restaurant.id
    assert data["original_filename"] == filename
    assert data["mime_type"] == "video/mp4"
    assert data["file_size"] > 0
    assert "duration" in data
    assert data["message"] == "Video subido exitosamente"


@pytest.mark.asyncio
async def test_upload_restaurant_video_unauthorized(
    client: AsyncClient, owner_with_restaurant, db_session: AsyncSession
):
    """Test that uploading video without authentication fails."""
    restaurant = owner_with_restaurant["restaurant"]
    
    filename, file_content = create_test_video("test_video.mp4")
    files = {"file": (filename, file_content, "video/mp4")}
    
    response = await client.post(
        f"/api/v1/restaurants/{restaurant.id}/videos",
        files=files,
    )
    
    assert response.status_code in [401, 403]  # Can be 401 or 403 depending on FastAPI security


@pytest.mark.asyncio
async def test_upload_restaurant_video_wrong_owner(
    client: AsyncClient, owner_with_restaurant, db_session: AsyncSession
):
    """Test that uploading video to another owner's restaurant fails."""
    restaurant = owner_with_restaurant["restaurant"]
    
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
        f"/api/v1/restaurants/{restaurant.id}/videos",
        files=files,
        headers={"Authorization": f"Bearer {other_token}"},
    )
    
    assert response.status_code == 403


@pytest.mark.asyncio
async def test_get_restaurant_videos(
    client: AsyncClient, owner_with_restaurant, db_session: AsyncSession
):
    """Test getting all videos for a restaurant."""
    restaurant = owner_with_restaurant["restaurant"]
    token = owner_with_restaurant["token"]
    
    # Upload two videos
    for i in range(2):
        filename, file_content = create_test_video(f"test_video_{i}.mp4")
        files = {"file": (filename, file_content, "video/mp4")}
        await client.post(
            f"/api/v1/restaurants/{restaurant.id}/videos",
            files=files,
            headers={"Authorization": f"Bearer {token}"},
        )
    
    # Get all videos
    response = await client.get(f"/api/v1/restaurants/{restaurant.id}/videos")
    
    assert response.status_code == 200
    data = response.json()
    assert len(data) == 2
    assert all(vid["restaurant_id"] == restaurant.id for vid in data)


@pytest.mark.asyncio
async def test_delete_restaurant_video(
    client: AsyncClient, owner_with_restaurant, db_session: AsyncSession
):
    """Test deleting a restaurant video."""
    restaurant = owner_with_restaurant["restaurant"]
    token = owner_with_restaurant["token"]
    
    # Upload a video
    filename, file_content = create_test_video("test_video.mp4")
    files = {"file": (filename, file_content, "video/mp4")}
    upload_response = await client.post(
        f"/api/v1/restaurants/{restaurant.id}/videos",
        files=files,
        headers={"Authorization": f"Bearer {token}"},
    )
    video_id = upload_response.json()["id"]
    
    # Delete the video
    response = await client.delete(
        f"/api/v1/restaurants/{restaurant.id}/videos/{video_id}",
        headers={"Authorization": f"Bearer {token}"},
    )
    
    assert response.status_code == 204
    
    # Verify video was deleted
    get_response = await client.get(f"/api/v1/restaurants/{restaurant.id}/videos")
    assert len(get_response.json()) == 0


@pytest.mark.asyncio
async def test_upload_restaurant_video_max_limit(
    client: AsyncClient, owner_with_restaurant, db_session: AsyncSession
):
    """Test that uploading beyond max limit fails."""
    restaurant = owner_with_restaurant["restaurant"]
    token = owner_with_restaurant["token"]
    
    # Upload max number of videos
    for i in range(MAX_VIDEOS_PER_ESTABLISHMENT):
        filename, file_content = create_test_video(f"test_video_{i}.mp4")
        files = {"file": (filename, file_content, "video/mp4")}
        await client.post(
            f"/api/v1/restaurants/{restaurant.id}/videos",
            files=files,
            headers={"Authorization": f"Bearer {token}"},
        )
    
    # Try to upload one more
    filename, file_content = create_test_video("overflow.mp4")
    files = {"file": (filename, file_content, "video/mp4")}
    response = await client.post(
        f"/api/v1/restaurants/{restaurant.id}/videos",
        files=files,
        headers={"Authorization": f"Bearer {token}"},
    )
    
    assert response.status_code == 400
    assert "límite máximo" in response.json()["detail"]


@pytest.mark.asyncio
async def test_upload_restaurant_video_invalid_format(
    client: AsyncClient, owner_with_restaurant, db_session: AsyncSession
):
    """Test that uploading invalid file format fails."""
    restaurant = owner_with_restaurant["restaurant"]
    token = owner_with_restaurant["token"]
    
    # Try to upload a text file
    files = {"file": ("test.txt", io.BytesIO(b"not a video"), "text/plain")}
    
    response = await client.post(
        f"/api/v1/restaurants/{restaurant.id}/videos",
        files=files,
        headers={"Authorization": f"Bearer {token}"},
    )
    
    assert response.status_code == 400
    assert "no permitido" in response.json()["detail"]
