"""Tests for activity image upload functionality (US-50)."""

import io
from pathlib import Path

import pytest
from httpx import AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession

from vibetrip_backend.core.roles import ROLES
from vibetrip_backend.core.security import create_access_token, hash_password
from vibetrip_backend.core.storage import MAX_IMAGES_PER_ACTIVITY
from vibetrip_backend.models.activity import Activity
from vibetrip_backend.models.activity_image import ActivityImage
from vibetrip_backend.models.establishment import Establishment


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


@pytest.mark.asyncio
async def test_upload_image_success(client: AsyncClient, db_session: AsyncSession):
    """
    Test successful image upload to activity.
    
    Acceptance criteria:
    - El dueño debe disponer de una opción para seleccionar y cargar fotos desde su dispositivo
    - Las fotos cargadas deben quedar asociadas a la actividad correspondiente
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
        tipo="culinario",
        establishment_id=establishment.id,
    )
    db_session.add(activity)
    await db_session.commit()
    await db_session.refresh(activity)
    
    # Create access token
    token = create_access_token(sub=str(establishment.id), role=ROLES.ESTABLISHMENT)
    
    # Upload image
    filename, file_content = create_test_image("test_image.jpg")
    files = {"file": (filename, file_content, "image/jpeg")}
    
    response = await client.post(
        f"/api/v1/activities/{activity.id}/images",
        files=files,
        headers={"Authorization": f"Bearer {token}"},
    )
    
    assert response.status_code == 201
    data = response.json()
    assert data["activity_id"] == activity.id
    assert data["original_filename"] == filename
    assert data["mime_type"] == "image/jpeg"
    assert data["file_size"] > 0
    assert "message" in data
    assert data["message"] == "Imagen subida exitosamente"


@pytest.mark.asyncio
async def test_upload_multiple_images(client: AsyncClient, db_session: AsyncSession):
    """
    Test uploading multiple images.
    
    Acceptance criteria:
    - El sistema debe permitir subir una o varias fotos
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
        tipo="culinario",
        establishment_id=establishment.id,
    )
    db_session.add(activity)
    await db_session.commit()
    await db_session.refresh(activity)
    
    token = create_access_token(sub=str(establishment.id), role=ROLES.ESTABLISHMENT)
    
    # Upload first image
    filename1, file_content1 = create_test_image("image1.jpg")
    files1 = {"file": (filename1, file_content1, "image/jpeg")}
    response1 = await client.post(
        f"/api/v1/activities/{activity.id}/images",
        files=files1,
        headers={"Authorization": f"Bearer {token}"},
    )
    assert response1.status_code == 201
    
    # Upload second image
    filename2, file_content2 = create_test_image("image2.jpg")
    files2 = {"file": (filename2, file_content2, "image/jpeg")}
    response2 = await client.post(
        f"/api/v1/activities/{activity.id}/images",
        files=files2,
        headers={"Authorization": f"Bearer {token}"},
    )
    assert response2.status_code == 201
    
    # Verify both images exist
    response = await client.get(f"/api/v1/activities/{activity.id}/images")
    assert response.status_code == 200
    images = response.json()
    assert len(images) == 2


@pytest.mark.asyncio
async def test_upload_image_exceeds_limit(client: AsyncClient, db_session: AsyncSession):
    """
    Test that uploading images respects the maximum limit.
    
    Acceptance criteria:
    - El sistema debe limitar la cantidad máxima de fotos permitidas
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
        tipo="culinario",
        establishment_id=establishment.id,
    )
    db_session.add(activity)
    await db_session.commit()
    await db_session.refresh(activity)
    
    token = create_access_token(sub=str(establishment.id), role=ROLES.ESTABLISHMENT)
    
    # Create MAX_IMAGES_PER_ACTIVITY images in the database
    for i in range(MAX_IMAGES_PER_ACTIVITY):
        image = ActivityImage(
            activity_id=activity.id,
            image_url=f"uploads/activities/test_{i}.jpg",
            original_filename=f"test_{i}.jpg",
            file_size=1000,
            mime_type="image/jpeg",
        )
        db_session.add(image)
    await db_session.commit()
    
    # Try to upload one more image
    filename, file_content = create_test_image("extra.jpg")
    files = {"file": (filename, file_content, "image/jpeg")}
    response = await client.post(
        f"/api/v1/activities/{activity.id}/images",
        files=files,
        headers={"Authorization": f"Bearer {token}"},
    )
    
    assert response.status_code == 400
    assert "límite máximo" in response.json()["detail"]


@pytest.mark.asyncio
async def test_upload_image_invalid_file_type(client: AsyncClient, db_session: AsyncSession):
    """
    Test that only valid image types are accepted.
    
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
        tipo="culinario",
        establishment_id=establishment.id,
    )
    db_session.add(activity)
    await db_session.commit()
    await db_session.refresh(activity)
    
    token = create_access_token(sub=str(establishment.id), role=ROLES.ESTABLISHMENT)
    
    # Try to upload a non-image file
    files = {"file": ("test.txt", io.BytesIO(b"not an image"), "text/plain")}
    response = await client.post(
        f"/api/v1/activities/{activity.id}/images",
        files=files,
        headers={"Authorization": f"Bearer {token}"},
    )
    
    assert response.status_code == 400
    assert "Tipo de archivo no permitido" in response.json()["detail"]


@pytest.mark.asyncio
async def test_upload_image_too_large(client: AsyncClient, db_session: AsyncSession):
    """
    Test that file size limits are enforced.
    
    Acceptance criteria:
    - El sistema debe limitar el tamaño de fotos permitidas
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
        tipo="culinario",
        establishment_id=establishment.id,
    )
    db_session.add(activity)
    await db_session.commit()
    await db_session.refresh(activity)
    
    token = create_access_token(sub=str(establishment.id), role=ROLES.ESTABLISHMENT)
    
    # Create a file that's too large (6 MB, limit is 5 MB)
    large_content = b"x" * (6 * 1024 * 1024)
    files = {"file": ("large.jpg", io.BytesIO(large_content), "image/jpeg")}
    response = await client.post(
        f"/api/v1/activities/{activity.id}/images",
        files=files,
        headers={"Authorization": f"Bearer {token}"},
    )
    
    assert response.status_code == 400
    assert "demasiado grande" in response.json()["detail"]


@pytest.mark.asyncio
async def test_get_activity_images(client: AsyncClient, db_session: AsyncSession):
    """
    Test retrieving all images for an activity.
    
    Acceptance criteria:
    - Las fotos subidas deben visualizarse en la vista pública de la actividad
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
        tipo="culinario",
        establishment_id=establishment.id,
    )
    db_session.add(activity)
    await db_session.commit()
    await db_session.refresh(activity)
    
    # Add images to the database
    image1 = ActivityImage(
        activity_id=activity.id,
        image_url="uploads/activities/test1.jpg",
        original_filename="test1.jpg",
        file_size=1000,
        mime_type="image/jpeg",
    )
    image2 = ActivityImage(
        activity_id=activity.id,
        image_url="uploads/activities/test2.jpg",
        original_filename="test2.jpg",
        file_size=2000,
        mime_type="image/png",
    )
    db_session.add_all([image1, image2])
    await db_session.commit()
    
    # Get images (no authentication required for public view)
    response = await client.get(f"/api/v1/activities/{activity.id}/images")
    
    assert response.status_code == 200
    images = response.json()
    assert len(images) == 2
    assert any(img["original_filename"] == "test1.jpg" for img in images)
    assert any(img["original_filename"] == "test2.jpg" for img in images)


@pytest.mark.asyncio
async def test_get_images_activity_not_found(client: AsyncClient, db_session: AsyncSession):
    """Test getting images for non-existent activity returns 404."""
    response = await client.get("/api/v1/activities/99999/images")
    
    assert response.status_code == 404
    assert "no encontrada" in response.json()["detail"]


@pytest.mark.asyncio
async def test_delete_image_success(client: AsyncClient, db_session: AsyncSession):
    """
    Test successful image deletion.
    
    Acceptance criteria:
    - El dueño debe poder eliminar imágenes de su actividad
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
        tipo="culinario",
        establishment_id=establishment.id,
    )
    db_session.add(activity)
    await db_session.commit()
    await db_session.refresh(activity)
    
    # Add an image
    image = ActivityImage(
        activity_id=activity.id,
        image_url="uploads/activities/test.jpg",
        original_filename="test.jpg",
        file_size=1000,
        mime_type="image/jpeg",
    )
    db_session.add(image)
    await db_session.commit()
    await db_session.refresh(image)
    
    token = create_access_token(sub=str(establishment.id), role=ROLES.ESTABLISHMENT)
    
    # Delete the image
    response = await client.delete(
        f"/api/v1/activities/{activity.id}/images/{image.id}",
        headers={"Authorization": f"Bearer {token}"},
    )
    
    assert response.status_code == 204


@pytest.mark.asyncio
async def test_delete_image_not_found(client: AsyncClient, db_session: AsyncSession):
    """Test deleting non-existent image returns 404."""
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
        tipo="culinario",
        establishment_id=establishment.id,
    )
    db_session.add(activity)
    await db_session.commit()
    await db_session.refresh(activity)
    
    token = create_access_token(sub=str(establishment.id), role=ROLES.ESTABLISHMENT)
    
    # Try to delete non-existent image
    response = await client.delete(
        f"/api/v1/activities/{activity.id}/images/99999",
        headers={"Authorization": f"Bearer {token}"},
    )
    
    assert response.status_code == 404
    assert "no encontrada" in response.json()["detail"]


@pytest.mark.asyncio
async def test_delete_image_unauthorized(client: AsyncClient, db_session: AsyncSession):
    """Test that only the owner can delete images."""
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
    
    # Create activity for establishment1
    activity = Activity(
        titulo="Test Activity",
        descripcion="Test Description",
        tipo="culinario",
        establishment_id=establishment1.id,
    )
    db_session.add(activity)
    await db_session.commit()
    await db_session.refresh(activity)
    
    # Add image to activity
    image = ActivityImage(
        activity_id=activity.id,
        image_url="uploads/activities/test.jpg",
        original_filename="test.jpg",
        file_size=1000,
        mime_type="image/jpeg",
    )
    db_session.add(image)
    await db_session.commit()
    await db_session.refresh(image)
    
    # Try to delete with establishment2's token
    token = create_access_token(sub=str(establishment2.id), role=ROLES.ESTABLISHMENT)
    response = await client.delete(
        f"/api/v1/activities/{activity.id}/images/{image.id}",
        headers={"Authorization": f"Bearer {token}"},
    )
    
    assert response.status_code == 403
    assert "No tienes permiso" in response.json()["detail"]


@pytest.mark.asyncio
async def test_upload_image_unauthorized(client: AsyncClient, db_session: AsyncSession):
    """Test that only the owner can upload images."""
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
    
    # Create activity for establishment1
    activity = Activity(
        titulo="Test Activity",
        descripcion="Test Description",
        tipo="culinario",
        establishment_id=establishment1.id,
    )
    db_session.add(activity)
    await db_session.commit()
    await db_session.refresh(activity)
    
    # Try to upload to activity with establishment2's token
    token = create_access_token(sub=str(establishment2.id), role=ROLES.ESTABLISHMENT)
    filename, file_content = create_test_image("test.jpg")
    files = {"file": (filename, file_content, "image/jpeg")}
    
    response = await client.post(
        f"/api/v1/activities/{activity.id}/images",
        files=files,
        headers={"Authorization": f"Bearer {token}"},
    )
    
    assert response.status_code == 403
    assert "No tienes permiso" in response.json()["detail"]


@pytest.mark.asyncio
async def test_upload_image_activity_not_found(client: AsyncClient, db_session: AsyncSession):
    """Test uploading image to non-existent activity returns 404."""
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
    filename, file_content = create_test_image("test.jpg")
    files = {"file": (filename, file_content, "image/jpeg")}
    
    # Try to upload to non-existent activity
    response = await client.post(
        "/api/v1/activities/99999/images",
        files=files,
        headers={"Authorization": f"Bearer {token}"},
    )
    
    assert response.status_code == 404
    assert "no encontrada" in response.json()["detail"]


@pytest.mark.asyncio
async def test_upload_png_image(client: AsyncClient, db_session: AsyncSession):
    """Test uploading a PNG image."""
    establishment = Establishment(
        email="restaurant@example.com",
        hashed_password=hash_password("password123"),
        name="Test Restaurant",
    )
    db_session.add(establishment)
    await db_session.commit()
    await db_session.refresh(establishment)
    
    activity = Activity(
        titulo="Test Activity",
        descripcion="Test Description",
        tipo="culinario",
        establishment_id=establishment.id,
    )
    db_session.add(activity)
    await db_session.commit()
    await db_session.refresh(activity)
    
    token = create_access_token(sub=str(establishment.id), role=ROLES.ESTABLISHMENT)
    
    # Create a minimal PNG
    png_content = (
        b'\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR\x00\x00\x00\x01\x00\x00\x00\x01'
        b'\x08\x06\x00\x00\x00\x1f\x15\xc4\x89\x00\x00\x00\nIDATx\x9cc\x00\x01'
        b'\x00\x00\x05\x00\x01\r\n-\xb4\x00\x00\x00\x00IEND\xaeB`\x82'
    )
    files = {"file": ("test.png", io.BytesIO(png_content), "image/png")}
    
    response = await client.post(
        f"/api/v1/activities/{activity.id}/images",
        files=files,
        headers={"Authorization": f"Bearer {token}"},
    )
    
    assert response.status_code == 201
    data = response.json()
    assert data["mime_type"] == "image/png"


@pytest.mark.asyncio
async def test_get_images_returns_empty_list(client: AsyncClient, db_session: AsyncSession):
    """Test getting images when there are none returns empty list."""
    establishment = Establishment(
        email="restaurant@example.com",
        hashed_password=hash_password("password123"),
        name="Test Restaurant",
    )
    db_session.add(establishment)
    await db_session.commit()
    await db_session.refresh(establishment)
    
    activity = Activity(
        titulo="Test Activity",
        descripcion="Test Description",
        tipo="culinario",
        establishment_id=establishment.id,
    )
    db_session.add(activity)
    await db_session.commit()
    await db_session.refresh(activity)
    
    response = await client.get(f"/api/v1/activities/{activity.id}/images")
    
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
    
    activity = Activity(
        titulo="Test Activity",
        descripcion="Test Description",
        tipo="culinario",
        establishment_id=establishment.id,
    )
    db_session.add(activity)
    await db_session.commit()
    await db_session.refresh(activity)
    
    filename, file_content = create_test_image("test.jpg")
    files = {"file": (filename, file_content, "image/jpeg")}
    
    response = await client.post(
        f"/api/v1/activities/{activity.id}/images",
        files=files,
    )
    
    assert response.status_code == 403


@pytest.mark.asyncio
async def test_get_image_file(client: AsyncClient, db_session: AsyncSession):
    """Test retrieving the actual image file."""
    from vibetrip_backend.core.storage import ensure_activity_upload_dir
    
    # Ensure upload directory exists
    ensure_activity_upload_dir()
    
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
        tipo="culinario",
        establishment_id=establishment.id,
    )
    db_session.add(activity)
    await db_session.commit()
    await db_session.refresh(activity)
    
    # Upload an image first
    token = create_access_token(sub=str(establishment.id), role=ROLES.ESTABLISHMENT)
    filename, file_content = create_test_image("test.jpg")
    files = {"file": (filename, file_content, "image/jpeg")}
    
    upload_response = await client.post(
        f"/api/v1/activities/{activity.id}/images",
        files=files,
        headers={"Authorization": f"Bearer {token}"},
    )
    
    assert upload_response.status_code == 201
    image_data = upload_response.json()
    image_id = image_data["id"]
    image_url = image_data["image_url"]
    
    # Verify file exists using same logic as endpoint
    file_path = Path(image_url)
    if not file_path.is_absolute():
        file_path = file_path.resolve()
    assert file_path.exists(), f"File should exist at {file_path}, but it doesn't. Image URL: {image_url}"
    
    # Now retrieve the image file (endpoint handles relative paths, with legacy absolute path support)
    response = await client.get(
        f"/api/v1/activities/{activity.id}/images/{image_id}/file"
    )
    
    assert response.status_code == 200
    assert response.headers["content-type"] == "image/jpeg"
    assert len(response.content) > 0


@pytest.mark.asyncio
async def test_get_image_file_not_found(client: AsyncClient, db_session: AsyncSession):
    """Test retrieving non-existent image file returns 404."""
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
        tipo="culinario",
        establishment_id=establishment.id,
    )
    db_session.add(activity)
    await db_session.commit()
    await db_session.refresh(activity)
    
    # Try to get non-existent image
    response = await client.get(
        f"/api/v1/activities/{activity.id}/images/99999/file"
    )
    
    assert response.status_code == 404
