"""Tests for owner profile update functionality."""

import pytest
from httpx import AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession
import json

from vibetrip_backend.models.owner import Owner
from vibetrip_backend.core.security import hash_password, create_access_token
from vibetrip_backend.core.roles import ROLES


@pytest.mark.asyncio
async def test_update_owner_name_success(
    client: AsyncClient, db_session: AsyncSession
):
    """Test that an owner can successfully update its own name."""
    owner = Owner(
        email="restaurant@example.com",
        hashed_password=hash_password("password123"),
        name="Original Restaurant Name",
    )
    db_session.add(owner)
    await db_session.commit()
    await db_session.refresh(owner)

    token = create_access_token(sub=str(owner.id), role=ROLES.OWNER)

    new_name = "Updated Restaurant Name"
    response = await client.put(
        f"/api/v1/owners/{owner.id}",
        data={"name": new_name},
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 200
    data = response.json()
    assert data["name"] == new_name

    await db_session.refresh(owner)
    assert owner.name == new_name


@pytest.mark.asyncio
async def test_update_owner_not_found(
    client: AsyncClient, db_session: AsyncSession
):
    """Test that updating when the authenticated owner no longer exists returns 404."""
    owner = Owner(
        email="owner@example.com",
        hashed_password=hash_password("password123"),
        name="My Restaurant",
    )
    db_session.add(owner)
    await db_session.commit()
    await db_session.refresh(owner)

    token = create_access_token(sub=str(owner.id), role=ROLES.OWNER)

    # Simulate the owner being deleted before the update
    await db_session.delete(owner)
    await db_session.commit()

    response = await client.put(
        f"/api/v1/owners/{owner.id}",
        data={"name": "New Name"},
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 404


@pytest.mark.asyncio
async def test_update_only_own_owner(
    client: AsyncClient, db_session: AsyncSession
):
    """Test that an owner can only update its own data and not affect others."""
    owner1 = Owner(
        email="restaurant1@example.com",
        hashed_password=hash_password("password123"),
        name="Restaurant One",
    )
    owner2 = Owner(
        email="restaurant2@example.com",
        hashed_password=hash_password("password456"),
        name="Restaurant Two",
    )
    db_session.add(owner1)
    db_session.add(owner2)
    await db_session.commit()
    await db_session.refresh(owner1)
    await db_session.refresh(owner2)

    token = create_access_token(sub=str(owner1.id), role=ROLES.OWNER)

    response = await client.put(
        f"/api/v1/owners/{owner1.id}",
        data={"name": "My Own New Name"},
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 200
    await db_session.refresh(owner1)
    await db_session.refresh(owner2)
    assert owner1.name == "My Own New Name"
    assert owner2.name == "Restaurant Two"


@pytest.mark.asyncio
async def test_update_owner_empty_name_rejected(
    client: AsyncClient, db_session: AsyncSession
):
    """Test that empty names are rejected."""
    owner = Owner(
        email="restaurant@example.com",
        hashed_password=hash_password("password123"),
        name="Original Name",
    )
    db_session.add(owner)
    await db_session.commit()
    await db_session.refresh(owner)

    token = create_access_token(sub=str(owner.id), role=ROLES.OWNER)

    response = await client.put(
        f"/api/v1/owners/{owner.id}",
        data={"name": ""},
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 422

    await db_session.refresh(owner)
    assert owner.name == "Original Name"


@pytest.mark.asyncio
async def test_update_owner_name_max_length(
    client: AsyncClient, db_session: AsyncSession
):
    """Test that name respects the maximum length of 150 characters."""
    owner = Owner(
        email="restaurant@example.com",
        hashed_password=hash_password("password123"),
        name="Original Name",
    )
    db_session.add(owner)
    await db_session.commit()
    await db_session.refresh(owner)

    token = create_access_token(sub=str(owner.id), role=ROLES.OWNER)

    # Test with exactly 150 characters (should succeed)
    valid_name = "A" * 150
    response = await client.put(
        f"/api/v1/owners/{owner.id}",
        data={"name": valid_name},
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 200
    assert response.json()["name"] == valid_name

    # Test with 151 characters (should fail)
    invalid_name = "B" * 151
    response = await client.put(
        f"/api/v1/owners/{owner.id}",
        data={"name": invalid_name},
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 422

    await db_session.refresh(owner)
    assert owner.name == valid_name


@pytest.mark.asyncio
async def test_update_owner_without_authentication(
    client: AsyncClient, db_session: AsyncSession
):
    """Test that updating without authentication returns 403."""
    owner = Owner(
        email="restaurant@example.com",
        hashed_password=hash_password("password123"),
        name="Original Name",
    )
    db_session.add(owner)
    await db_session.commit()
    await db_session.refresh(owner)

    response = await client.put(
        f"/api/v1/owners/{owner.id}",
        data={"name": "Hacked Name"},
    )

    assert response.status_code == 403

    await db_session.refresh(owner)
    assert owner.name == "Original Name"


@pytest.mark.asyncio
async def test_update_owner_whitespace_name_rejected(
    client: AsyncClient, db_session: AsyncSession
):
    """Test that names with only whitespace are rejected."""
    owner = Owner(
        email="restaurant@example.com",
        hashed_password=hash_password("password123"),
        name="Original Name",
    )
    db_session.add(owner)
    await db_session.commit()
    await db_session.refresh(owner)
    
    token = create_access_token(sub=str(owner.id), role=ROLES.OWNER)

    response = await client.put(
        f"/api/v1/owners/{owner.id}",
        data={"name": "   "},
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 422


@pytest.mark.asyncio
async def test_update_owner_by_tourist_forbidden(
    client: AsyncClient, db_session: AsyncSession
):
    """Test that a user with a TOURIST role cannot update an owner."""
    from vibetrip_backend.models.tourist import Tourist

    owner = Owner(
        email="restaurant@example.com",
        hashed_password=hash_password("password123"),
        name="Original Name",
    )
    tourist = Tourist(
        email="tourist@example.com", hashed_password=hash_password("touristpass"), first_name="Test", last_name="Tourist"
    )
    db_session.add_all([owner, tourist])
    await db_session.commit()
    await db_session.refresh(tourist)

    token = create_access_token(sub=str(tourist.id), role=ROLES.TOURIST)

    response = await client.put(
        f"/api/v1/owners/{owner.id}",
        data={"name": "Tourist Hack"},
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 403


@pytest.mark.asyncio
async def test_update_owner_contact_phone_success(
    client: AsyncClient, db_session: AsyncSession
):
    """An owner can update its contact_phone with a valid format."""
    owner = Owner(
        email="restaurant@example.com",
        hashed_password=hash_password("password123"),
        name="Original Restaurant Name",
        contact_phone=None,
    )
    db_session.add(owner)
    await db_session.commit()
    await db_session.refresh(owner)

    token = create_access_token(sub=str(owner.id), role=ROLES.OWNER)

    new_phone = "+54 (11) 1234-5678"
    response = await client.put(
        f"/api/v1/owners/{owner.id}",
        data={"contact_phone": new_phone},
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 200
    data = response.json()
    assert data["contact_phone"] == new_phone

    await db_session.refresh(owner)
    assert owner.contact_phone == new_phone


@pytest.mark.asyncio
async def test_update_owner_contact_phone_invalid_length(
    client: AsyncClient, db_session: AsyncSession
):
    """Phone numbers with fewer than 10 digits are rejected (422) and unchanged in DB."""
    owner = Owner(
        email="restaurant2@example.com",
        hashed_password=hash_password("password123"),
        name="Original Name",
        contact_phone="1111111111",
    )
    db_session.add(owner)
    await db_session.commit()
    await db_session.refresh(owner)

    token = create_access_token(sub=str(owner.id), role=ROLES.OWNER)

    invalid_phone = "123-456-789"  # 9 digits
    response = await client.put(
        f"/api/v1/owners/{owner.id}",
        data={"contact_phone": invalid_phone},
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 422

    await db_session.refresh(owner)
    assert owner.contact_phone == "1111111111"


@pytest.mark.asyncio
async def test_update_owner_contact_email_success(
    client: AsyncClient, db_session: AsyncSession
):
    """An owner can update its contact_email with a valid email address."""
    owner = Owner(
        email="restaurant4@example.com",
        hashed_password=hash_password("password123"),
        name="Original Name",
        contact_email=None,
    )
    db_session.add(owner)
    await db_session.commit()
    await db_session.refresh(owner)

    token = create_access_token(sub=str(owner.id), role=ROLES.OWNER)

    new_email = "contact@resto.com"
    response = await client.put(
        f"/api/v1/owners/{owner.id}",
        data={"contact_email": new_email},
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 200
    data = response.json()
    assert data["contact_email"] == new_email

    await db_session.refresh(owner)
    assert owner.contact_email == new_email


@pytest.mark.asyncio
async def test_update_owner_description_success(
    client: AsyncClient, db_session: AsyncSession
):
    """An owner can update its description."""
    owner = Owner(
        email="restaurant5@example.com",
        hashed_password=hash_password("password123"),
        name="Original Name",
        description=None,
    )
    db_session.add(owner)
    await db_session.commit()
    await db_session.refresh(owner)

    token = create_access_token(sub=str(owner.id), role=ROLES.OWNER)

    new_description = "A wonderful place to eat and enjoy"
    response = await client.put(
        f"/api/v1/owners/{owner.id}",
        data={"description": new_description},
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 200
    data = response.json()
    assert data["description"] == new_description

    await db_session.refresh(owner)
    assert owner.description == new_description


@pytest.mark.asyncio
async def test_update_owner_website_success(
    client: AsyncClient, db_session: AsyncSession
):
    """An owner can update its website with a valid URL."""
    owner = Owner(
        email="restaurant6@example.com",
        hashed_password=hash_password("password123"),
        name="Original Name",
        website=None,
    )
    db_session.add(owner)
    await db_session.commit()
    await db_session.refresh(owner)

    token = create_access_token(sub=str(owner.id), role=ROLES.OWNER)

    new_website = "https://myrestaurant.com"
    response = await client.put(
        f"/api/v1/owners/{owner.id}",
        data={"website": new_website},
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 200
    data = response.json()
    assert data["website"] == new_website

    await db_session.refresh(owner)
    assert owner.website == new_website


@pytest.mark.asyncio
async def test_update_owner_website_invalid_url(
    client: AsyncClient, db_session: AsyncSession
):
    """Test that invalid website URLs are rejected."""
    owner = Owner(
        email="restaurant7@example.com",
        hashed_password=hash_password("password123"),
        name="Original Name",
        website=None,
    )
    db_session.add(owner)
    await db_session.commit()
    await db_session.refresh(owner)

    token = create_access_token(sub=str(owner.id), role=ROLES.OWNER)

    invalid_website = "not-a-valid-url"
    response = await client.put(
        f"/api/v1/owners/{owner.id}",
        data={"website": invalid_website},
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 422


@pytest.mark.asyncio
async def test_update_owner_social_networks_success(
    client: AsyncClient, db_session: AsyncSession
):
    """An owner can update its social networks with valid URLs."""
    owner = Owner(
        email="restaurant8@example.com",
        hashed_password=hash_password("password123"),
        name="Original Name",
        social_networks=None,
    )
    db_session.add(owner)
    await db_session.commit()
    await db_session.refresh(owner)

    token = create_access_token(sub=str(owner.id), role=ROLES.OWNER)

    new_social_networks = [
        "https://facebook.com/myrestaurant",
        "https://instagram.com/myrestaurant",
    ]
    response = await client.put(
        f"/api/v1/owners/{owner.id}",
        data={"social_networks": json.dumps(new_social_networks)},
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 200
    data = response.json()
    assert data["social_networks"] == new_social_networks

    await db_session.refresh(owner)
    assert owner.social_networks == new_social_networks


@pytest.mark.asyncio
async def test_update_owner_social_networks_invalid_url(
    client: AsyncClient, db_session: AsyncSession
):
    """Test that invalid social network URLs are rejected."""
    owner = Owner(
        email="restaurant9@example.com",
        hashed_password=hash_password("password123"),
        name="Original Name",
        social_networks=None,
    )
    db_session.add(owner)
    await db_session.commit()
    await db_session.refresh(owner)

    token = create_access_token(sub=str(owner.id), role=ROLES.OWNER)

    invalid_social_networks = ["not-a-valid-url", "https://instagram.com/test"]
    response = await client.put(
        f"/api/v1/owners/{owner.id}",
        data={"social_networks": json.dumps(invalid_social_networks)},
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 422


@pytest.mark.asyncio
async def test_update_owner_multiple_fields(
    client: AsyncClient, db_session: AsyncSession
):
    """Test updating multiple fields at once."""
    owner = Owner(
        email="restaurant10@example.com",
        hashed_password=hash_password("password123"),
        name="Original Name",
    )
    db_session.add(owner)
    await db_session.commit()
    await db_session.refresh(owner)

    token = create_access_token(sub=str(owner.id), role=ROLES.OWNER)

    social_networks_list = ["https://facebook.com/new", "https://instagram.com/new"]
    update_data = {
        "name": "New Restaurant Name",
        "description": "A great place to eat",
        "contact_phone": "+54 11 1234-5678",
        "contact_email": "info@newrestaurant.com",
        "website": "https://newrestaurant.com",
        "social_networks": json.dumps(social_networks_list),
    }
    response = await client.put(
        f"/api/v1/owners/{owner.id}",
        data=update_data,
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 200
    data = response.json()
    assert data["name"] == update_data["name"]
    assert data["description"] == update_data["description"]
    assert data["contact_phone"] == update_data["contact_phone"]
    assert data["contact_email"] == update_data["contact_email"]
    assert data["website"] == update_data["website"]
    assert data["social_networks"] == social_networks_list

    await db_session.refresh(owner)
    assert owner.name == update_data["name"]
    assert owner.description == update_data["description"]
    assert owner.social_networks == social_networks_list


@pytest.mark.asyncio
async def test_update_owner_another_owner_forbidden(
    client: AsyncClient, db_session: AsyncSession
):
    """Test that an owner cannot update another owner's data."""
    owner1 = Owner(
        email="restaurant1@example.com",
        hashed_password=hash_password("password123"),
        name="Restaurant One",
    )
    owner2 = Owner(
        email="restaurant2@example.com",
        hashed_password=hash_password("password456"),
        name="Restaurant Two",
    )
    db_session.add(owner1)
    db_session.add(owner2)
    await db_session.commit()
    await db_session.refresh(owner1)
    await db_session.refresh(owner2)

    # Token for owner1
    token = create_access_token(sub=str(owner1.id), role=ROLES.OWNER)

    # Try to update owner2 using owner1's token
    response = await client.put(
        f"/api/v1/owners/{owner2.id}",
        data={"name": "Hacked Name"},
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 403

    # Verify owner2's name wasn't changed
    await db_session.refresh(owner2)
    assert owner2.name == "Restaurant Two"


import io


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
async def test_update_owner_profile_picture_success(
    client: AsyncClient, db_session: AsyncSession
):
    """Test that an owner can upload a profile picture."""
    owner = Owner(
        email="restaurant@example.com",
        hashed_password=hash_password("password123"),
        name="Restaurant Name",
    )
    db_session.add(owner)
    await db_session.commit()
    await db_session.refresh(owner)

    token = create_access_token(sub=str(owner.id), role=ROLES.OWNER)

    filename, file_content = create_test_image("profile.jpg")
    files = {"profile_picture": (filename, file_content, "image/jpeg")}
    
    response = await client.put(
        f"/api/v1/owners/{owner.id}",
        files=files,
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 200
    data = response.json()
    assert data["profile_picture_url"] is not None
    assert data["profile_picture_original_filename"] == filename
    assert data["profile_picture_mime_type"] == "image/jpeg"
    assert data["profile_picture_file_size"] is not None

    await db_session.refresh(owner)
    assert owner.profile_picture_url is not None


@pytest.mark.asyncio
async def test_update_owner_profile_picture_invalid_file_type(
    client: AsyncClient, db_session: AsyncSession
):
    """Test that only valid image types are accepted for profile picture."""
    owner = Owner(
        email="restaurant2@example.com",
        hashed_password=hash_password("password123"),
        name="Restaurant Name",
    )
    db_session.add(owner)
    await db_session.commit()
    await db_session.refresh(owner)

    token = create_access_token(sub=str(owner.id), role=ROLES.OWNER)

    # Try to upload a non-image file
    files = {"profile_picture": ("test.txt", io.BytesIO(b"not an image"), "text/plain")}
    response = await client.put(
        f"/api/v1/owners/{owner.id}",
        files=files,
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 400


@pytest.mark.asyncio
async def test_update_owner_profile_picture_too_large(
    client: AsyncClient, db_session: AsyncSession
):
    """Test that file size limits are enforced for profile picture."""
    owner = Owner(
        email="restaurant3@example.com",
        hashed_password=hash_password("password123"),
        name="Restaurant Name",
    )
    db_session.add(owner)
    await db_session.commit()
    await db_session.refresh(owner)

    token = create_access_token(sub=str(owner.id), role=ROLES.OWNER)

    # Create a file that's too large (6 MB, limit is typically 5 MB)
    large_content = b"x" * (6 * 1024 * 1024)
    files = {"profile_picture": ("large.jpg", io.BytesIO(large_content), "image/jpeg")}
    
    response = await client.put(
        f"/api/v1/owners/{owner.id}",
        files=files,
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 400


@pytest.mark.asyncio
async def test_update_owner_profile_picture_and_fields(
    client: AsyncClient, db_session: AsyncSession
):
    """Test updating profile picture along with other fields."""
    owner = Owner(
        email="restaurant4@example.com",
        hashed_password=hash_password("password123"),
        name="Original Name",
    )
    db_session.add(owner)
    await db_session.commit()
    await db_session.refresh(owner)

    token = create_access_token(sub=str(owner.id), role=ROLES.OWNER)

    filename, file_content = create_test_image("profile.jpg")
    files = {"profile_picture": (filename, file_content, "image/jpeg")}
    data = {"name": "Updated Name", "description": "New description"}
    
    response = await client.put(
        f"/api/v1/owners/{owner.id}",
        files=files,
        data=data,
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 200
    result = response.json()
    assert result["name"] == "Updated Name"
    assert result["description"] == "New description"
    assert result["profile_picture_url"] is not None

    await db_session.refresh(owner)
    assert owner.name == "Updated Name"
    assert owner.description == "New description"
    assert owner.profile_picture_url is not None


@pytest.mark.asyncio
async def test_update_owner_replace_profile_picture(
    client: AsyncClient, db_session: AsyncSession
):
    """Test replacing an existing profile picture with a new one."""
    owner = Owner(
        email="restaurant5@example.com",
        hashed_password=hash_password("password123"),
        name="Restaurant Name",
        profile_picture_url="old_picture.jpg",
        profile_picture_original_filename="old.jpg",
        profile_picture_mime_type="image/jpeg",
        profile_picture_file_size=1000,
    )
    db_session.add(owner)
    await db_session.commit()
    await db_session.refresh(owner)

    token = create_access_token(sub=str(owner.id), role=ROLES.OWNER)

    filename, file_content = create_test_image("new_profile.jpg")
    files = {"profile_picture": (filename, file_content, "image/jpeg")}
    
    response = await client.put(
        f"/api/v1/owners/{owner.id}",
        files=files,
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 200
    data = response.json()
    assert data["profile_picture_original_filename"] == filename
    assert data["profile_picture_url"] != "old_picture.jpg"

    await db_session.refresh(owner)
    assert owner.profile_picture_original_filename == filename
