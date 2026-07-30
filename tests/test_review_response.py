import pytest
from datetime import date, time
from httpx import AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession

from vibetrip_backend.core.security import create_access_token
from vibetrip_backend.models.owner import Owner
from vibetrip_backend.models.restaurant import Restaurant
from vibetrip_backend.models.restaurant_reservation import RestaurantReservation
from vibetrip_backend.models.review import Review
from vibetrip_backend.models.tourist import Tourist
from tests.conftest import generate_test_verification_code

@pytest.mark.asyncio
async def test_create_review_response_success(
    client: AsyncClient,
    db_session: AsyncSession,
):
    # 1. Create Owner
    owner = Owner(
        email="owner_response@example.com",
        hashed_password="hashed_password",
        name="Owner Name",
        is_verified=True
    )
    db_session.add(owner)
    await db_session.commit()
    await db_session.refresh(owner)

    # 2. Create Restaurant
    restaurant = Restaurant(
        owner_id=owner.id,
        title="Test Restaurant Response",
        description="Description",
        country="Country",
        locality="Locality",
        place_id="place_id_response",
        postal_code="12345",
        additional_info="Info",
        formatted_address="Address",
        latitude=0.0,
        longitude=0.0,
        contact_email="contact_response@example.com"
    )
    db_session.add(restaurant)
    await db_session.commit()
    await db_session.refresh(restaurant)

    # 3. Create Tourist
    tourist = Tourist(email="tourist_response@example.com", hashed_password="hashed_password", first_name="First", last_name="Last")
    db_session.add(tourist)
    await db_session.commit()
    await db_session.refresh(tourist)

    # 4. Create Reservation
    code = await generate_test_verification_code(db_session)
    reservation = RestaurantReservation(
        restaurant_id=restaurant.id,
        user_id=tourist.id,
        reservation_date=date(2023, 1, 1),
        reservation_time=time(12, 0),
        attendees=2,
        reservation_duration=60,
        first_name="First",
        last_name="Last",
        email="t@t.com",
        phone="1234567890",
        status="confirmed",
        verification_code=code
    )
    db_session.add(reservation)
    await db_session.commit()
    await db_session.refresh(reservation)

    # 5. Create Review
    review = Review(
        title="Great place",
        description="Loved it",
        rating=5,
        tourist_id=tourist.id,
        restaurant_id=restaurant.id,
        restaurant_reservation_id=reservation.id
    )
    db_session.add(review)
    await db_session.commit()
    await db_session.refresh(review)

    # 6. Create Response
    token = create_access_token(sub=str(owner.id), role="owner")
    headers = {"Authorization": f"Bearer {token}"}
    
    response = await client.post(
        f"/api/v1/reviews/{review.id}/response",
        json={"text": "Thank you!"},
        headers=headers
    )
    
    assert response.status_code == 201
    data = response.json()
    assert data["text"] == "Thank you!"
    assert data["review_id"] == review.id
    assert data["owner_id"] == owner.id

@pytest.mark.asyncio
async def test_create_review_response_wrong_owner(
    client: AsyncClient,
    db_session: AsyncSession,
):
    # Create Owner 1 (Restaurant Owner)
    owner1 = Owner(email="owner1@example.com", hashed_password="pwd", is_verified=True)
    db_session.add(owner1)
    
    # Create Owner 2 (Other Owner)
    owner2 = Owner(email="owner2@example.com", hashed_password="pwd", is_verified=True)
    db_session.add(owner2)
    
    await db_session.commit()
    await db_session.refresh(owner1)
    await db_session.refresh(owner2)

    # Create Restaurant
    restaurant = Restaurant(
        owner_id=owner1.id,
        title="Rest", description="Desc", country="C", locality="L", place_id="pid",
        postal_code="1", additional_info="I", formatted_address="A", latitude=0, longitude=0,
        contact_email="e@e.com"
    )
    db_session.add(restaurant)
    await db_session.commit()
    await db_session.refresh(restaurant)
    
    # Create Tourist & Review (skipping reservation for brevity if possible, but model enforces FK usually)
    # Actually Review needs reservation_id usually, but let's see if we can bypass or create minimal
    tourist = Tourist(email="t@t.com", hashed_password="pwd", first_name="First", last_name="Last")
    db_session.add(tourist)
    await db_session.commit()
    await db_session.refresh(tourist)
    
    code = await generate_test_verification_code(db_session)
    reservation = RestaurantReservation(
        restaurant_id=restaurant.id, user_id=tourist.id, reservation_date=date(2023,1,1),
        reservation_time=time(12,0), attendees=2, reservation_duration=60,
        first_name="First", last_name="Last", email="t@t.com", phone="1234567890",
        status="confirmed",
        verification_code=code
    )
    db_session.add(reservation)
    await db_session.commit()
    await db_session.refresh(reservation)
    
    review = Review(
        title="T", description="D", rating=5, tourist_id=tourist.id,
        restaurant_id=restaurant.id, restaurant_reservation_id=reservation.id
    )
    db_session.add(review)
    await db_session.commit()
    await db_session.refresh(review)
    
    # Try to respond as Owner 2
    token = create_access_token(sub=str(owner2.id), role="owner")
    headers = {"Authorization": f"Bearer {token}"}
    
    response = await client.post(
        f"/api/v1/reviews/{review.id}/response",
        json={"text": "Hacker response"},
        headers=headers
    )
    
    assert response.status_code == 403

@pytest.mark.asyncio
async def test_create_review_response_duplicate(
    client: AsyncClient,
    db_session: AsyncSession,
):
    # Setup
    owner = Owner(email="owner_dup@example.com", hashed_password="pwd", is_verified=True)
    db_session.add(owner)
    await db_session.commit()
    await db_session.refresh(owner)
    
    restaurant = Restaurant(
        owner_id=owner.id, title="R", description="D", country="C", locality="L", place_id="pid2",
        postal_code="1", additional_info="I", formatted_address="A", latitude=0, longitude=0,
        contact_email="e2@e.com"
    )
    db_session.add(restaurant)
    await db_session.commit()
    await db_session.refresh(restaurant)
    
    tourist = Tourist(email="t2@t.com", hashed_password="pwd", first_name="First", last_name="Last")
    db_session.add(tourist)
    await db_session.commit()
    await db_session.refresh(tourist)
    
    code = await generate_test_verification_code(db_session)
    reservation = RestaurantReservation(
        restaurant_id=restaurant.id, user_id=tourist.id, reservation_date=date(2023,1,1),
        reservation_time=time(12,0), attendees=2, reservation_duration=60,
        first_name="First", last_name="Last", email="t@t.com", phone="1234567890",
        status="confirmed",
        verification_code=code
    )
    db_session.add(reservation)
    await db_session.commit()
    await db_session.refresh(reservation)
    
    review = Review(
        title="T", description="D", rating=5, tourist_id=tourist.id,
        restaurant_id=restaurant.id, restaurant_reservation_id=reservation.id
    )
    db_session.add(review)
    await db_session.commit()
    await db_session.refresh(review)
    
    token = create_access_token(sub=str(owner.id), role="owner")
    headers = {"Authorization": f"Bearer {token}"}
    
    # First response
    response = await client.post(
        f"/api/v1/reviews/{review.id}/response",
        json={"text": "First"},
        headers=headers
    )
    assert response.status_code == 201
    
    # Second response
    response = await client.post(
        f"/api/v1/reviews/{review.id}/response",
        json={"text": "Second"},
        headers=headers
    )
    assert response.status_code == 409

@pytest.mark.asyncio
async def test_create_review_response_empty_text(
    client: AsyncClient,
    db_session: AsyncSession,
):
    # Setup
    owner = Owner(email="owner_empty@example.com", hashed_password="pwd", is_verified=True)
    db_session.add(owner)
    await db_session.commit()
    await db_session.refresh(owner)
    
    restaurant = Restaurant(
        owner_id=owner.id, title="R", description="D", country="C", locality="L", place_id="pid3",
        postal_code="1", additional_info="I", formatted_address="A", latitude=0, longitude=0,
        contact_email="e3@e.com"
    )
    db_session.add(restaurant)
    await db_session.commit()
    await db_session.refresh(restaurant)
    
    tourist = Tourist(email="t3@t.com", hashed_password="pwd", first_name="First", last_name="Last")
    db_session.add(tourist)
    await db_session.commit()
    await db_session.refresh(tourist)
    
    code = await generate_test_verification_code(db_session)
    reservation = RestaurantReservation(
        restaurant_id=restaurant.id, user_id=tourist.id, reservation_date=date(2023,1,1),
        reservation_time=time(12,0), attendees=2, reservation_duration=60,
        first_name="First", last_name="Last", email="t@t.com", phone="1234567890",
        status="confirmed",
        verification_code=code
    )
    db_session.add(reservation)
    await db_session.commit()
    await db_session.refresh(reservation)
    
    review = Review(
        title="T", description="D", rating=5, tourist_id=tourist.id,
        restaurant_id=restaurant.id, restaurant_reservation_id=reservation.id
    )
    db_session.add(review)
    await db_session.commit()
    await db_session.refresh(review)
    
    token = create_access_token(sub=str(owner.id), role="owner")
    headers = {"Authorization": f"Bearer {token}"}
    
    # Empty text
    response = await client.post(
        f"/api/v1/reviews/{review.id}/response",
        json={"text": "   "},
        headers=headers
    )
    assert response.status_code == 422
