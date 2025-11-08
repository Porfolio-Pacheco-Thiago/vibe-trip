"""Tests for owner GET endpoints."""

import pytest
from httpx import AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession

from vibetrip_backend.core.security import hash_password
from vibetrip_backend.models.owner import Owner


@pytest.mark.asyncio
async def test_get_owner_by_id_success(
    client: AsyncClient, db_session: AsyncSession
):
    """Test retrieving owner by ID returns full owner data."""
    owner = Owner(
        email="owner@example.com",
        hashed_password=hash_password("password123"),
        name="Test Owner",
        contact_phone="+54 11 1234-5678",
        contact_email="contact@owner.com",
        description="A great place",
        website="https://owner.com",
        social_networks=["https://facebook.com/owner"],
        place_id="ChIJ123",
        formatted_address="123 Main St",
        latitude=-34.603722,
        longitude=-58.381592,
        profile_picture_url="/uploads/profile.jpg",
        profile_picture_original_filename="profile.jpg",
        profile_picture_file_size=12345,
        profile_picture_mime_type="image/jpeg",
    )
    db_session.add(owner)
    await db_session.commit()
    await db_session.refresh(owner)

    response = await client.get(f"/api/v1/owners/{owner.id}")

    assert response.status_code == 200
    data = response.json()
    assert data["id"] == owner.id
    assert data["email"] == "owner@example.com"
    assert data["name"] == "Test Owner"
    assert data["contact_phone"] == "+54 11 1234-5678"
    assert data["description"] == "A great place"
    assert data["place_id"] == "ChIJ123"
    assert data["formatted_address"] == "123 Main St"
    assert data["latitude"] == -34.603722
    assert data["profile_picture_url"] == "/uploads/profile.jpg"


@pytest.mark.asyncio
async def test_get_owner_by_id_not_found(
    client: AsyncClient, db_session: AsyncSession
):
    """Test getting non-existent owner returns 404."""
    response = await client.get("/api/v1/owners/99999")

    assert response.status_code == 404
    assert "no encontrado" in response.json()["detail"].lower()


@pytest.mark.asyncio
async def test_get_owner_profile_success(
    client: AsyncClient, db_session: AsyncSession
):
    """Test retrieving owner profile returns only profile attributes."""
    owner = Owner(
        email="owner2@example.com",
        hashed_password=hash_password("password123"),
        name="Test Owner 2",
        contact_phone="+54 11 9999-8888",
        contact_email="info@owner2.com",
        description="Another great place",
        website="https://owner2.com",
        social_networks=["https://instagram.com/owner2"],
        # Location data that should NOT be in profile response
        place_id="ChIJ456",
        formatted_address="456 Second St",
        latitude=-34.5,
        longitude=-58.4,
    )
    db_session.add(owner)
    await db_session.commit()
    await db_session.refresh(owner)

    response = await client.get(f"/api/v1/owners/{owner.id}/profile")

    assert response.status_code == 200
    data = response.json()
    # Should have profile attributes
    assert data["name"] == "Test Owner 2"
    assert data["contact_phone"] == "+54 11 9999-8888"
    assert data["contact_email"] == "info@owner2.com"
    assert data["description"] == "Another great place"
    assert data["website"] == "https://owner2.com"
    assert data["social_networks"] == ["https://instagram.com/owner2"]
    # Should NOT have location or profile picture fields
    assert "place_id" not in data
    assert "formatted_address" not in data
    assert "latitude" not in data
    assert "profile_picture_url" not in data


@pytest.mark.asyncio
async def test_get_owner_profile_not_found(
    client: AsyncClient, db_session: AsyncSession
):
    """Test getting profile for non-existent owner returns 404."""
    response = await client.get("/api/v1/owners/99999/profile")

    assert response.status_code == 404


@pytest.mark.asyncio
async def test_get_owner_location_success(
    client: AsyncClient, db_session: AsyncSession
):
    """Test retrieving owner location returns only location data."""
    owner = Owner(
        email="owner3@example.com",
        hashed_password=hash_password("password123"),
        name="Test Owner 3",
        # Profile data that should NOT be in location response
        contact_phone="+54 11 7777-6666",
        description="Nice place",
        # Location data
        place_id="ChIJ789",
        formatted_address="789 Third Ave",
        latitude=-34.6,
        longitude=-58.5,
        country="Argentina",
        locality="Buenos Aires",
        postal_code="C1000",
        additional_info="Floor 2, Apt 5",
    )
    db_session.add(owner)
    await db_session.commit()
    await db_session.refresh(owner)

    response = await client.get(f"/api/v1/owners/{owner.id}/location")

    assert response.status_code == 200
    data = response.json()
    # Should have location fields
    assert data["place_id"] == "ChIJ789"
    assert data["formatted_address"] == "789 Third Ave"
    assert data["latitude"] == -34.6
    assert data["longitude"] == -58.5
    assert data["country"] == "Argentina"
    assert data["locality"] == "Buenos Aires"
    assert data["postal_code"] == "C1000"
    assert data["additional_info"] == "Floor 2, Apt 5"
    # Should NOT have profile fields
    assert "name" not in data
    assert "contact_phone" not in data
    assert "description" not in data


@pytest.mark.asyncio
async def test_get_owner_location_not_found(
    client: AsyncClient, db_session: AsyncSession
):
    """Test getting location for non-existent owner returns 404."""
    response = await client.get("/api/v1/owners/99999/location")

    assert response.status_code == 404


@pytest.mark.asyncio
async def test_get_owner_location_no_data(
    client: AsyncClient, db_session: AsyncSession
):
    """Test retrieving location when owner has no location data returns null fields."""
    owner = Owner(
        email="owner4@example.com",
        hashed_password=hash_password("password123"),
        name="Test Owner 4",
    )
    db_session.add(owner)
    await db_session.commit()
    await db_session.refresh(owner)

    response = await client.get(f"/api/v1/owners/{owner.id}/location")

    assert response.status_code == 200
    data = response.json()
    assert data["place_id"] is None
    assert data["formatted_address"] is None
    assert data["latitude"] is None
    assert data["longitude"] is None


@pytest.mark.asyncio
async def test_get_owner_profile_picture_success(
    client: AsyncClient, db_session: AsyncSession
):
    """Test retrieving owner profile picture info."""
    owner = Owner(
        email="owner5@example.com",
        hashed_password=hash_password("password123"),
        name="Test Owner 5",
        profile_picture_url="/uploads/owner5.jpg",
        profile_picture_original_filename="my_picture.jpg",
        profile_picture_file_size=54321,
        profile_picture_mime_type="image/jpeg",
    )
    db_session.add(owner)
    await db_session.commit()
    await db_session.refresh(owner)

    response = await client.get(f"/api/v1/owners/{owner.id}/profile-picture")

    assert response.status_code == 200
    data = response.json()
    assert data["profile_picture_url"] == "/uploads/owner5.jpg"
    assert data["profile_picture_original_filename"] == "my_picture.jpg"
    assert data["profile_picture_file_size"] == 54321
    assert data["profile_picture_mime_type"] == "image/jpeg"
    # Should NOT have other fields
    assert "name" not in data
    assert "email" not in data


@pytest.mark.asyncio
async def test_get_owner_profile_picture_no_picture(
    client: AsyncClient, db_session: AsyncSession
):
    """Test retrieving profile picture info when owner has no picture."""
    owner = Owner(
        email="owner6@example.com",
        hashed_password=hash_password("password123"),
        name="Test Owner 6",
    )
    db_session.add(owner)
    await db_session.commit()
    await db_session.refresh(owner)

    response = await client.get(f"/api/v1/owners/{owner.id}/profile-picture")

    assert response.status_code == 200
    data = response.json()
    assert data["profile_picture_url"] is None
    assert data["profile_picture_original_filename"] is None
    assert data["profile_picture_file_size"] is None
    assert data["profile_picture_mime_type"] is None


@pytest.mark.asyncio
async def test_get_owner_profile_picture_not_found(
    client: AsyncClient, db_session: AsyncSession
):
    """Test getting profile picture for non-existent owner returns 404."""
    response = await client.get("/api/v1/owners/99999/profile-picture")

    assert response.status_code == 404
