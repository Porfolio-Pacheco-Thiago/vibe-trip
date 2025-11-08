"""Tests for restaurant image upload functionality."""

import io

import pytest
import pytest_asyncio
from httpx import AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession

from vibetrip_backend.core.roles import ROLES
from vibetrip_backend.core.security import create_access_token, hash_password
from vibetrip_backend.core.storage import MAX_IMAGES_PER_ESTABLISHMENT
from vibetrip_backend.models.owner import Owner
from vibetrip_backend.models.restaurant import Restaurant
from vibetrip_backend.models.restaurant_image import RestaurantImage


def create_test_image(filename: str = "test.jpg", content: bytes = None) -> tuple:
    """Create a test image file."""
    if content is None:
        # Create a minimal valid JPEG header
        content = (
            b'\xff\xd8\xff\xe0\x00\x10JFIF\x00\x01\x01\x00\x00\x01\x00\x01\x00\x00'
            b'\xff\xdb\x00C\x00\x08\x06\x06\x07\x06\x05\x08\x07\x07\x07\t\t\x08\n\x0c'
            b'\x14\r\x0c\x0b\x0b\x0c\x19\x12\x13\x0f\x14\x1d\x1a\x1f\x1e\x1d\x1a\x1c'
            b'\x1c $.\' ",#\x1c\x1c(7),01444\x1f\'9=82<.342\xff\xc0\x00\x0b\x08\x00\x01'
            b'\x00\x01\x01\x01\x11\x00\xff\xc4\x00\x1f\x00\x00\x01\x05\x01\x01\x01\x01'
            b'\x01\x01\x00\x00\x00\x00\x00\x00\x00\x00\x01\x02\x03\x04\x05\x06\x07\x08'
            b'\t\n\x0b\xff\xc4\x00\xb5\x10\x00\x02\x01\x03\x03\x02\x04\x03\x05\x05\x04'
            b'\x04\x00\x00\x01}\x01\x02\x03\x00\x04\x11\x05\x12!1A\x06\x13Qa\x07"q\x142'
            b'\x81\x91\xa1\x08#B\xb1\xc1\x15R\xd1\xf0$3br\x82\t\n\x16\x17\x18\x19\x1a%&'
            b"'()*456789:CDEFGHIJSTUVWXYZcdefghijstuvwxyz\x83\x84\x85\x86\x87\x88\x89\x8a"
            b'\x92\x93\x94\x95\x96\x97\x98\x99\x9a\xa2\xa3\xa4\xa5\xa6\xa7\xa8\xa9\xaa\xb2'
            b'\xb3\xb4\xb5\xb6\xb7\xb8\xb9\xba\xc2\xc3\xc4\xc5\xc6\xc7\xc8\xc9\xca\xd2\xd3'
            b'\xd4\xd5\xd6\xd7\xd8\xd9\xda\xe1\xe2\xe3\xe4\xe5\xe6\xe7\xe8\xe9\xea\xf1\xf2'
            b'\xf3\xf4\xf5\xf6\xf7\xf8\xf9\xfa\xff\xda\x00\x08\x01\x01\x00\x00?\x00\xfe\xfe'
            b'\xfa(\xa2\x8a\x00\xff\xd9'
        )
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
async def test_upload_restaurant_image_success(
    client: AsyncClient, owner_with_restaurant, db_session: AsyncSession
):
    """Test successful image upload to restaurant."""
    restaurant = owner_with_restaurant["restaurant"]
    token = owner_with_restaurant["token"]
    
    filename, file_content = create_test_image("test_image.jpg")
    files = {"file": (filename, file_content, "image/jpeg")}
    
    response = await client.post(
        f"/api/v1/restaurants/{restaurant.id}/images",
        files=files,
        headers={"Authorization": f"Bearer {token}"},
    )
    
    assert response.status_code == 201
    data = response.json()
    assert data["restaurant_id"] == restaurant.id
    assert data["original_filename"] == filename
    assert data["mime_type"] == "image/jpeg"
    assert data["file_size"] > 0
    assert data["message"] == "Imagen subida exitosamente"


@pytest.mark.asyncio
async def test_upload_restaurant_image_unauthorized(
    client: AsyncClient, owner_with_restaurant, db_session: AsyncSession
):
    """Test that uploading image without authentication fails."""
    restaurant = owner_with_restaurant["restaurant"]
    
    filename, file_content = create_test_image("test_image.jpg")
    files = {"file": (filename, file_content, "image/jpeg")}
    
    response = await client.post(
        f"/api/v1/restaurants/{restaurant.id}/images",
        files=files,
    )
    
    assert response.status_code in [401, 403]  # Can be 401 or 403 depending on FastAPI security


@pytest.mark.asyncio
async def test_upload_restaurant_image_wrong_owner(
    client: AsyncClient, owner_with_restaurant, db_session: AsyncSession
):
    """Test that uploading image to another owner's restaurant fails."""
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
    
    filename, file_content = create_test_image("test_image.jpg")
    files = {"file": (filename, file_content, "image/jpeg")}
    
    response = await client.post(
        f"/api/v1/restaurants/{restaurant.id}/images",
        files=files,
        headers={"Authorization": f"Bearer {other_token}"},
    )
    
    assert response.status_code == 403


@pytest.mark.asyncio
async def test_get_restaurant_images(
    client: AsyncClient, owner_with_restaurant, db_session: AsyncSession
):
    """Test getting all images for a restaurant."""
    restaurant = owner_with_restaurant["restaurant"]
    token = owner_with_restaurant["token"]
    
    # Upload two images
    for i in range(2):
        filename, file_content = create_test_image(f"test_image_{i}.jpg")
        files = {"file": (filename, file_content, "image/jpeg")}
        await client.post(
            f"/api/v1/restaurants/{restaurant.id}/images",
            files=files,
            headers={"Authorization": f"Bearer {token}"},
        )
    
    # Get all images
    response = await client.get(f"/api/v1/restaurants/{restaurant.id}/images")
    
    assert response.status_code == 200
    data = response.json()
    assert len(data) == 2
    assert all(img["restaurant_id"] == restaurant.id for img in data)


@pytest.mark.asyncio
async def test_delete_restaurant_image(
    client: AsyncClient, owner_with_restaurant, db_session: AsyncSession
):
    """Test deleting a restaurant image."""
    restaurant = owner_with_restaurant["restaurant"]
    token = owner_with_restaurant["token"]
    
    # Upload an image
    filename, file_content = create_test_image("test_image.jpg")
    files = {"file": (filename, file_content, "image/jpeg")}
    upload_response = await client.post(
        f"/api/v1/restaurants/{restaurant.id}/images",
        files=files,
        headers={"Authorization": f"Bearer {token}"},
    )
    image_id = upload_response.json()["id"]
    
    # Delete the image
    response = await client.delete(
        f"/api/v1/restaurants/{restaurant.id}/images/{image_id}",
        headers={"Authorization": f"Bearer {token}"},
    )
    
    assert response.status_code == 204
    
    # Verify image was deleted
    get_response = await client.get(f"/api/v1/restaurants/{restaurant.id}/images")
    assert len(get_response.json()) == 0


@pytest.mark.asyncio
async def test_upload_restaurant_image_max_limit(
    client: AsyncClient, owner_with_restaurant, db_session: AsyncSession
):
    """Test that uploading beyond max limit fails."""
    restaurant = owner_with_restaurant["restaurant"]
    token = owner_with_restaurant["token"]
    
    # Upload max number of images
    for i in range(MAX_IMAGES_PER_ESTABLISHMENT):
        filename, file_content = create_test_image(f"test_image_{i}.jpg")
        files = {"file": (filename, file_content, "image/jpeg")}
        await client.post(
            f"/api/v1/restaurants/{restaurant.id}/images",
            files=files,
            headers={"Authorization": f"Bearer {token}"},
        )
    
    # Try to upload one more
    filename, file_content = create_test_image("overflow.jpg")
    files = {"file": (filename, file_content, "image/jpeg")}
    response = await client.post(
        f"/api/v1/restaurants/{restaurant.id}/images",
        files=files,
        headers={"Authorization": f"Bearer {token}"},
    )
    
    assert response.status_code == 400
    assert "límite máximo" in response.json()["detail"]


@pytest.mark.asyncio
async def test_upload_restaurant_image_invalid_format(
    client: AsyncClient, owner_with_restaurant, db_session: AsyncSession
):
    """Test that uploading invalid file format fails."""
    restaurant = owner_with_restaurant["restaurant"]
    token = owner_with_restaurant["token"]
    
    # Try to upload a text file
    files = {"file": ("test.txt", io.BytesIO(b"not an image"), "text/plain")}
    
    response = await client.post(
        f"/api/v1/restaurants/{restaurant.id}/images",
        files=files,
        headers={"Authorization": f"Bearer {token}"},
    )
    
    assert response.status_code == 400
    assert "no permitido" in response.json()["detail"]
