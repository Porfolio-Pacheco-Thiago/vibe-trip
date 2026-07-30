"""Tests for tour image upload functionality."""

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
from vibetrip_backend.models.tour_image import TourImage
from vibetrip_backend.models.tours_agency import ToursAgency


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
async def test_upload_tour_image_success(
    client: AsyncClient, owner_with_tour, db_session: AsyncSession
):
    """Test successful image upload to tour."""
    tour = owner_with_tour["tour"]
    token = owner_with_tour["token"]
    
    filename, file_content = create_test_image("test_image.jpg")
    files = {"file": (filename, file_content, "image/jpeg")}
    
    response = await client.post(
        f"/api/v1/tours/{tour.id}/images",
        files=files,
        headers={"Authorization": f"Bearer {token}"},
    )
    
    assert response.status_code == 201
    data = response.json()
    assert data["tour_id"] == tour.id
    assert data["original_filename"] == filename
    assert "image_url" in data
    assert data["message"] == "Imagen subida exitosamente"


@pytest.mark.asyncio
async def test_upload_tour_image_unauthorized(
    client: AsyncClient, owner_with_tour, db_session: AsyncSession
):
    """Test that uploading without authentication fails."""
    tour = owner_with_tour["tour"]
    
    filename, file_content = create_test_image()
    files = {"file": (filename, file_content, "image/jpeg")}
    
    response = await client.post(
        f"/api/v1/tours/{tour.id}/images",
        files=files,
    )
    
    assert response.status_code in [401, 403]


@pytest.mark.asyncio
async def test_upload_tour_image_wrong_owner(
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
    
    filename, file_content = create_test_image()
    files = {"file": (filename, file_content, "image/jpeg")}
    
    response = await client.post(
        f"/api/v1/tours/{tour.id}/images",
        files=files,
        headers={"Authorization": f"Bearer {other_token}"},
    )
    
    assert response.status_code == 403


@pytest.mark.asyncio
async def test_get_tour_images(
    client: AsyncClient, owner_with_tour, db_session: AsyncSession
):
    """Test retrieving all images for a tour."""
    tour = owner_with_tour["tour"]
    
    # Create some images
    image1 = TourImage(
        tour_id=tour.id,
        image_url="/uploads/test1.jpg",
        original_filename="test1.jpg",
        file_size=1024,
        mime_type="image/jpeg",
    )
    image2 = TourImage(
        tour_id=tour.id,
        image_url="/uploads/test2.jpg",
        original_filename="test2.jpg",
        file_size=2048,
        mime_type="image/jpeg",
    )
    db_session.add_all([image1, image2])
    await db_session.commit()
    
    response = await client.get(f"/api/v1/tours/{tour.id}/images")
    
    assert response.status_code == 200
    data = response.json()
    assert len(data) == 2
    assert all(img["tour_id"] == tour.id for img in data)


@pytest.mark.asyncio
async def test_delete_tour_image(
    client: AsyncClient, owner_with_tour, db_session: AsyncSession
):
    """Test deleting a tour image."""
    tour = owner_with_tour["tour"]
    token = owner_with_tour["token"]
    
    # Create an image
    image = TourImage(
        tour_id=tour.id,
        image_url="/uploads/test.jpg",
        original_filename="test.jpg",
        file_size=1024,
        mime_type="image/jpeg",
    )
    db_session.add(image)
    await db_session.commit()
    await db_session.refresh(image)
    
    response = await client.delete(
        f"/api/v1/tours/{tour.id}/images/{image.id}",
        headers={"Authorization": f"Bearer {token}"},
    )
    
    assert response.status_code == 204
    
    # Verify image was deleted
    result = await db_session.execute(
        TourImage.__table__.select().where(TourImage.id == image.id)
    )
    assert result.first() is None


@pytest.mark.asyncio
async def test_delete_tour_image_wrong_owner(
    client: AsyncClient, owner_with_tour, db_session: AsyncSession
):
    """Test that deleting another owner's tour image fails."""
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
    
    # Create an image
    image = TourImage(
        tour_id=tour.id,
        image_url="/uploads/test.jpg",
        original_filename="test.jpg",
        file_size=1024,
        mime_type="image/jpeg",
    )
    db_session.add(image)
    await db_session.commit()
    await db_session.refresh(image)
    
    response = await client.delete(
        f"/api/v1/tours/{tour.id}/images/{image.id}",
        headers={"Authorization": f"Bearer {other_token}"},
    )
    
    assert response.status_code == 403
