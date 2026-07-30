"""Tests for restaurant menu PDF upload functionality."""

import io

import pytest
import pytest_asyncio
from httpx import AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession

from vibetrip_backend.core.roles import ROLES
from vibetrip_backend.core.security import create_access_token, hash_password
from vibetrip_backend.models.owner import Owner
from vibetrip_backend.models.restaurant import Restaurant


def create_test_pdf(filename: str = "menu.pdf", size: int = 1024) -> tuple:
    """Create a test PDF file."""
    # Create a minimal PDF header
    content = b'%PDF-1.4\n%\xe2\xe3\xcf\xd3\n' + b'\x00' * size + b'\n%%EOF'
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
async def test_upload_restaurant_menu_success(
    client: AsyncClient, owner_with_restaurant, db_session: AsyncSession
):
    """Test successful menu PDF upload to restaurant."""
    restaurant = owner_with_restaurant["restaurant"]
    token = owner_with_restaurant["token"]
    
    filename, file_content = create_test_pdf("menu.pdf")
    files = {"menu_pdf": (filename, file_content, "application/pdf")}
    
    response = await client.put(
        f"/api/v1/restaurants/{restaurant.id}/menu",
        files=files,
        headers={"Authorization": f"Bearer {token}"},
    )
    
    assert response.status_code == 200
    data = response.json()
    assert data["menu_pdf_filename"] == filename
    assert data["menu_pdf_size"] > 0
    assert data["menu_pdf_url"] is not None
    assert data["menu_pdf_uploaded_at"] is not None


@pytest.mark.asyncio
async def test_upload_restaurant_menu_unauthorized(
    client: AsyncClient, owner_with_restaurant, db_session: AsyncSession
):
    """Test that uploading menu without authentication fails."""
    restaurant = owner_with_restaurant["restaurant"]
    
    filename, file_content = create_test_pdf("menu.pdf")
    files = {"menu_pdf": (filename, file_content, "application/pdf")}
    
    response = await client.put(
        f"/api/v1/restaurants/{restaurant.id}/menu",
        files=files,
    )
    
    assert response.status_code in [401, 403]  # Can be 401 or 403 depending on FastAPI security


@pytest.mark.asyncio
async def test_upload_restaurant_menu_wrong_owner(
    client: AsyncClient, owner_with_restaurant, db_session: AsyncSession
):
    """Test that uploading menu to another owner's restaurant fails."""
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
    
    filename, file_content = create_test_pdf("menu.pdf")
    files = {"menu_pdf": (filename, file_content, "application/pdf")}
    
    response = await client.put(
        f"/api/v1/restaurants/{restaurant.id}/menu",
        files=files,
        headers={"Authorization": f"Bearer {other_token}"},
    )
    
    assert response.status_code == 403


@pytest.mark.asyncio
async def test_replace_restaurant_menu(
    client: AsyncClient, owner_with_restaurant, db_session: AsyncSession
):
    """Test replacing an existing menu PDF."""
    restaurant = owner_with_restaurant["restaurant"]
    token = owner_with_restaurant["token"]
    
    # Upload first menu
    filename1, file_content1 = create_test_pdf("menu_v1.pdf", size=1024)
    files1 = {"menu_pdf": (filename1, file_content1, "application/pdf")}
    response1 = await client.put(
        f"/api/v1/restaurants/{restaurant.id}/menu",
        files=files1,
        headers={"Authorization": f"Bearer {token}"},
    )
    assert response1.status_code == 200
    old_url = response1.json()["menu_pdf_url"]
    
    # Upload second menu (replace)
    filename2, file_content2 = create_test_pdf("menu_v2.pdf", size=2048)
    files2 = {"menu_pdf": (filename2, file_content2, "application/pdf")}
    response2 = await client.put(
        f"/api/v1/restaurants/{restaurant.id}/menu",
        files=files2,
        headers={"Authorization": f"Bearer {token}"},
    )
    
    assert response2.status_code == 200
    data = response2.json()
    assert data["menu_pdf_filename"] == filename2
    assert data["menu_pdf_url"] != old_url  # Should be different
    assert data["menu_pdf_size"] > 1024  # Larger file


@pytest.mark.asyncio
async def test_upload_restaurant_menu_invalid_format(
    client: AsyncClient, owner_with_restaurant, db_session: AsyncSession
):
    """Test that uploading non-PDF file fails."""
    restaurant = owner_with_restaurant["restaurant"]
    token = owner_with_restaurant["token"]
    
    # Try to upload a text file
    files = {"menu_pdf": ("menu.txt", io.BytesIO(b"not a pdf"), "text/plain")}
    
    response = await client.put(
        f"/api/v1/restaurants/{restaurant.id}/menu",
        files=files,
        headers={"Authorization": f"Bearer {token}"},
    )
    
    assert response.status_code == 400
    assert "PDF" in response.json()["detail"] or "no permitido" in response.json()["detail"]


@pytest.mark.asyncio
async def test_upload_restaurant_menu_too_large(
    client: AsyncClient, owner_with_restaurant, db_session: AsyncSession
):
    """Test that uploading too large PDF fails."""
    restaurant = owner_with_restaurant["restaurant"]
    token = owner_with_restaurant["token"]
    
    # Create a PDF larger than 10MB
    filename, file_content = create_test_pdf("huge_menu.pdf", size=11 * 1024 * 1024)
    files = {"menu_pdf": (filename, file_content, "application/pdf")}
    
    response = await client.put(
        f"/api/v1/restaurants/{restaurant.id}/menu",
        files=files,
        headers={"Authorization": f"Bearer {token}"},
    )
    
    assert response.status_code == 400
    assert "grande" in response.json()["detail"]


@pytest.mark.asyncio
async def test_get_restaurant_with_menu(
    client: AsyncClient, owner_with_restaurant, db_session: AsyncSession
):
    """Test that menu information is included when getting restaurant."""
    restaurant = owner_with_restaurant["restaurant"]
    token = owner_with_restaurant["token"]
    
    # Upload menu
    filename, file_content = create_test_pdf("menu.pdf")
    files = {"menu_pdf": (filename, file_content, "application/pdf")}
    await client.put(
        f"/api/v1/restaurants/{restaurant.id}/menu",
        files=files,
        headers={"Authorization": f"Bearer {token}"},
    )
    
    # Get restaurant
    response = await client.get(f"/api/v1/restaurants/{restaurant.id}")
    
    assert response.status_code == 200
    data = response.json()
    assert data["menu_pdf_filename"] is not None
    assert data["menu_pdf_url"] is not None
    assert data["menu_pdf_size"] is not None
    assert data["menu_pdf_uploaded_at"] is not None
