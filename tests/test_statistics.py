"""Tests for owner statistics endpoints."""

from datetime import date, time, timedelta
from decimal import Decimal

import pytest
import pytest_asyncio
from httpx import AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession

from vibetrip_backend.core.roles import ROLES
from vibetrip_backend.core.security import create_access_token, hash_password
from vibetrip_backend.models.owner import Owner
from vibetrip_backend.models.restaurant import Restaurant
from vibetrip_backend.models.restaurant_reservation import RestaurantReservation
from vibetrip_backend.models.reservation_status import ReservationStatus
from vibetrip_backend.models.tour import Tour
from vibetrip_backend.models.tour_reservation import TourReservation
from vibetrip_backend.models.tourist import Tourist
from vibetrip_backend.models.tours_agency import ToursAgency
from vibetrip_backend.models.review import Review
from tests.conftest import generate_test_verification_code


@pytest_asyncio.fixture
async def owner_user(db_session: AsyncSession):
    """Create a verified owner user."""
    owner = Owner(
        email="owner@example.com",
        hashed_password=hash_password("password123!"),
        name="Test Owner",
        is_verified=True,
    )
    db_session.add(owner)
    await db_session.commit()
    await db_session.refresh(owner)

    token = create_access_token(sub=str(owner.id), role=ROLES.OWNER)
    return {"owner": owner, "token": token}


@pytest_asyncio.fixture
async def tourist_user(db_session: AsyncSession):
    """Create a verified tourist user."""
    tourist = Tourist(
        email="tourist@example.com",
        hashed_password=hash_password("password123!"),
        first_name="Test",
        last_name="Tourist",
        is_verified=True,
    )
    db_session.add(tourist)
    await db_session.commit()
    await db_session.refresh(tourist)

    token = create_access_token(sub=str(tourist.id), role=ROLES.TOURIST)
    return {"tourist": tourist, "token": token}


@pytest_asyncio.fixture
async def restaurant(db_session: AsyncSession, owner_user):
    """Create a test restaurant."""
    owner = owner_user["owner"]
    restaurant = Restaurant(
        owner_id=owner.id,
        title="Test Restaurant",
        description="A great place to eat",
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
    return restaurant


@pytest_asyncio.fixture
async def tours_agency(db_session: AsyncSession, owner_user):
    """Create a test tours agency."""
    owner = owner_user["owner"]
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
    return agency


@pytest_asyncio.fixture
async def tour(db_session: AsyncSession, tours_agency):
    """Create a test tour."""
    tour = Tour(
        agency_id=tours_agency.id,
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
    return tour


@pytest_asyncio.fixture
async def restaurant_reservation(
    db_session: AsyncSession, restaurant, tourist_user
):
    """Create a confirmed restaurant reservation."""
    tourist = tourist_user["tourist"]
    code = await generate_test_verification_code(db_session)
    reservation = RestaurantReservation(
        user_id=tourist.id,
        restaurant_id=restaurant.id,
        reservation_date=date(2025, 12, 15),
        reservation_time=time(19, 0),
        reservation_duration=60,
        attendees=4,
        first_name="Test",
        last_name="Tourist",
        email="tourist@example.com",
        phone="+1234567890",
        verification_code=code,
        status=ReservationStatus.CONFIRMED,
    )
    db_session.add(reservation)
    await db_session.commit()
    await db_session.refresh(reservation)
    return reservation


@pytest_asyncio.fixture
async def cancelled_restaurant_reservation(
    db_session: AsyncSession, restaurant, tourist_user
):
    """Create a cancelled restaurant reservation."""
    tourist = tourist_user["tourist"]
    code = await generate_test_verification_code(db_session)
    reservation = RestaurantReservation(
        user_id=tourist.id,
        restaurant_id=restaurant.id,
        reservation_date=date(2025, 12, 16),
        reservation_time=time(20, 0),
        reservation_duration=60,
        attendees=2,
        first_name="Test",
        last_name="Tourist",
        email="tourist@example.com",
        phone="+1234567890",
        verification_code=code,
        status=ReservationStatus.CANCELLED,
    )
    db_session.add(reservation)
    await db_session.commit()
    await db_session.refresh(reservation)
    return reservation


@pytest_asyncio.fixture
async def tour_reservation(db_session: AsyncSession, tour, tourist_user):
    """Create a confirmed tour reservation."""
    tourist = tourist_user["tourist"]
    code = await generate_test_verification_code(db_session)
    reservation = TourReservation(
        tourist_id=tourist.id,
        tour_id=tour.id,
        reservation_date=date(2025, 12, 15),
        reservation_time=time(10, 0),
        reservation_duration=60,
        attendees=3,
        first_name="Test",
        last_name="Tourist",
        email="tourist@example.com",
        phone="+1234567890",
        verification_code=code,
        status=ReservationStatus.CONFIRMED,
    )
    db_session.add(reservation)
    await db_session.commit()
    await db_session.refresh(reservation)
    return reservation


# Tests for total_agencies endpoint
@pytest.mark.asyncio
async def test_get_total_agencies_success(
    client: AsyncClient, owner_user, tours_agency
):
    """Test getting total number of agencies for an owner."""
    owner = owner_user["owner"]
    token = owner_user["token"]

    response = await client.get(
        f"/api/v1/ownersstatistics/{owner.id}/total_agencies",
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 200
    assert response.json() == 1


@pytest.mark.asyncio
async def test_get_total_agencies_no_agencies(client: AsyncClient, owner_user):
    """Test getting total agencies when owner has none."""
    owner = owner_user["owner"]
    token = owner_user["token"]

    response = await client.get(
        f"/api/v1/ownersstatistics/{owner.id}/total_agencies",
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 200
    assert response.json() == 0


@pytest.mark.asyncio
async def test_get_total_agencies_unauthorized(
    client: AsyncClient, owner_user, tours_agency
):
    """Test that accessing another owner's agencies is forbidden."""
    token = owner_user["token"]

    response = await client.get(
        "/api/v1/ownersstatistics/9999/total_agencies",
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 403


@pytest.mark.asyncio
async def test_get_total_agencies_no_token(client: AsyncClient, owner_user):
    """Test getting total agencies without authentication fails."""
    owner = owner_user["owner"]

    response = await client.get(
        f"/api/v1/ownersstatistics/{owner.id}/total_agencies",
    )

    assert response.status_code in [401, 403]


# Tests for total_restaurants endpoint
@pytest.mark.asyncio
async def test_get_total_restaurants_success(
    client: AsyncClient, owner_user, restaurant
):
    """Test getting total number of restaurants for an owner."""
    owner = owner_user["owner"]
    token = owner_user["token"]

    response = await client.get(
        f"/api/v1/ownersstatistics/{owner.id}/total_restaurants",
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 200
    assert response.json() == 1


@pytest.mark.asyncio
async def test_get_total_restaurants_no_restaurants(
    client: AsyncClient, owner_user
):
    """Test getting total restaurants when owner has none."""
    owner = owner_user["owner"]
    token = owner_user["token"]

    response = await client.get(
        f"/api/v1/ownersstatistics/{owner.id}/total_restaurants",
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 200
    assert response.json() == 0


@pytest.mark.asyncio
async def test_get_total_restaurants_unauthorized(
    client: AsyncClient, owner_user, restaurant
):
    """Test that accessing another owner's restaurants is forbidden."""
    token = owner_user["token"]

    response = await client.get(
        "/api/v1/ownersstatistics/9999/total_restaurants",
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 403


# Tests for total_reservations endpoint
@pytest.mark.asyncio
async def test_get_total_reservations_success(
    client: AsyncClient,
    owner_user,
    restaurant_reservation,
    tour_reservation,
):
    """Test getting total number of confirmed reservations."""
    owner = owner_user["owner"]
    token = owner_user["token"]

    response = await client.get(
        f"/api/v1/ownersstatistics/{owner.id}/total_reservations",
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 200
    # Both restaurant and tour reservations
    assert response.json() == 2


@pytest.mark.asyncio
async def test_get_total_reservations_no_reservations(
    client: AsyncClient, owner_user, restaurant
):
    """Test getting total reservations when there are none."""
    owner = owner_user["owner"]
    token = owner_user["token"]

    response = await client.get(
        f"/api/v1/ownersstatistics/{owner.id}/total_reservations",
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 200
    assert response.json() == 0


# Tests for total_atendees endpoint
@pytest.mark.asyncio
async def test_get_total_atendees_success(
    client: AsyncClient,
    owner_user,
    restaurant_reservation,
    tour_reservation,
):
    """Test getting total number of attendees."""
    owner = owner_user["owner"]
    token = owner_user["token"]

    response = await client.get(
        f"/api/v1/ownersstatistics/{owner.id}/total_atendees",
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 200
    # restaurant_reservation has 4 attendees, tour_reservation has 3
    assert response.json() == 7


@pytest.mark.asyncio
async def test_get_total_atendees_no_reservations(
    client: AsyncClient, owner_user, restaurant
):
    """Test getting total attendees when there are no reservations."""
    owner = owner_user["owner"]
    token = owner_user["token"]

    response = await client.get(
        f"/api/v1/ownersstatistics/{owner.id}/total_atendees",
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 200
    assert response.json() == 0


# Tests for cancelled_reservation_rate endpoint
@pytest.mark.asyncio
async def test_get_cancelled_reservation_rate_success(
    client: AsyncClient,
    owner_user,
    restaurant_reservation,
    cancelled_restaurant_reservation,
):
    """Test getting the cancellation rate."""
    owner = owner_user["owner"]
    token = owner_user["token"]

    response = await client.get(
        f"/api/v1/ownersstatistics/{owner.id}/cancelled_reservation_rate",
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 200
    # 1 cancelled out of 2 total = 0.5
    assert response.json() == 0.5


@pytest.mark.asyncio
async def test_get_cancelled_reservation_rate_no_cancellations(
    client: AsyncClient, owner_user, restaurant_reservation
):
    """Test cancellation rate when there are no cancellations."""
    owner = owner_user["owner"]
    token = owner_user["token"]

    response = await client.get(
        f"/api/v1/ownersstatistics/{owner.id}/cancelled_reservation_rate",
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 200
    assert response.json() == 0


# Tests for cancelled_and_confirmed_by_establishment endpoint
@pytest.mark.asyncio
async def test_get_cancelled_and_confirmed_by_establishment(
    client: AsyncClient,
    owner_user,
    restaurant_reservation,
    cancelled_restaurant_reservation,
):
    """Test getting confirmed/cancelled counts by establishment."""
    owner = owner_user["owner"]
    token = owner_user["token"]

    response = await client.get(
        f"/api/v1/ownersstatistics/{owner.id}/cancelled_and_confirmed_by_establishment",
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 200
    data = response.json()
    assert len(data) >= 1
    # First item should be the restaurant
    restaurant_stats = data[0]
    assert restaurant_stats["establishment"] == "Test Restaurant"
    assert restaurant_stats["confirmed"] == 1
    assert restaurant_stats["cancelled"] == 1


# Tests for max_reserved_hour endpoint
@pytest.mark.asyncio
async def test_get_max_reserved_hour_success(
    client: AsyncClient, owner_user, restaurant_reservation
):
    """Test getting the most reserved hour."""
    owner = owner_user["owner"]
    token = owner_user["token"]

    response = await client.get(
        f"/api/v1/ownersstatistics/{owner.id}/max_reserved_hour",
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 200
    data = response.json()
    # restaurant_reservation is at 19:00
    assert data["hour"] == 19
    assert data["reservations"] == 1


# Tests for daily_mean_reservations endpoint
@pytest.mark.asyncio
async def test_get_daily_mean_reservations_success(
    client: AsyncClient,
    owner_user,
    restaurant_reservation,
    tour_reservation,
):
    """Test getting daily mean reservations."""
    owner = owner_user["owner"]
    token = owner_user["token"]

    response = await client.get(
        f"/api/v1/ownersstatistics/{owner.id}/daily_mean_reservations",
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 200
    data = response.json()
    # Both reservations are on 2025-12-15, so mean = 2 reservations / 1 day
    assert data["mean"] == 2.0
    assert data["total_days"] == 1


@pytest.mark.asyncio
async def test_get_daily_mean_reservations_no_reservations(
    client: AsyncClient, owner_user, restaurant
):
    """Test daily mean when there are no reservations."""
    owner = owner_user["owner"]
    token = owner_user["token"]

    response = await client.get(
        f"/api/v1/ownersstatistics/{owner.id}/daily_mean_reservations",
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 200
    data = response.json()
    assert data["mean"] == 0
    assert data["total_days"] == 0


# Tests for daily_atendees endpoint
@pytest.mark.asyncio
async def test_get_daily_atendees_success(
    client: AsyncClient,
    owner_user,
    restaurant_reservation,
    tour_reservation,
):
    """Test getting daily attendees."""
    owner = owner_user["owner"]
    token = owner_user["token"]

    response = await client.get(
        f"/api/v1/ownersstatistics/{owner.id}/daily_atendees",
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 200
    data = response.json()
    # Both reservations are on 2025-12-15
    assert len(data) >= 1
    first_day = data[0]
    assert first_day["day"] == "2025-12-15"
    # restaurant has 4 attendees, tour has 3 = 7 total
    assert first_day["atendees"] == 7


# Tests for mean_reviews_punctuation endpoint
@pytest.mark.asyncio
async def test_get_mean_reviews_punctuation_no_reviews(
    client: AsyncClient, owner_user, restaurant
):
    """Test mean reviews punctuation when there are no reviews.
    
    Note: Currently this endpoint has a bug (ZeroDivisionError) when there
    are no reviews. This test documents the current behavior - ideally
    it should return 0 with status 200.
    """
    owner = owner_user["owner"]
    token = owner_user["token"]

    # Current behavior: raises ZeroDivisionError due to bug
    # Expected behavior: should return 0 with status 200
    with pytest.raises(ZeroDivisionError):
        await client.get(
            f"/api/v1/ownersstatistics/{owner.id}/mean_reviews_punctuation",
            headers={"Authorization": f"Bearer {token}"},
        )


# Tests for punctuation_by_establishment endpoint
@pytest.mark.asyncio
async def test_get_punctuation_by_establishment_no_reviews(
    client: AsyncClient, owner_user, restaurant, tours_agency
):
    """Test punctuation by establishment when there are no reviews.
    
    Note: Currently this endpoint has a bug (ZeroDivisionError) when there
    are no reviews. This test documents the current behavior.
    """
    owner = owner_user["owner"]
    token = owner_user["token"]

    # Current behavior: raises ZeroDivisionError due to bug
    # Expected behavior: should return list of establishments with null mean
    with pytest.raises(ZeroDivisionError):
        await client.get(
            f"/api/v1/ownersstatistics/{owner.id}/punctuation_by_establishment",
            headers={"Authorization": f"Bearer {token}"},
        )


# Tests for max_establishment_punctuation endpoint
@pytest.mark.asyncio
async def test_get_max_establishment_punctuation_no_reviews(
    client: AsyncClient, owner_user, restaurant
):
    """Test max establishment punctuation when there are no reviews."""
    owner = owner_user["owner"]
    token = owner_user["token"]

    response = await client.get(
        f"/api/v1/ownersstatistics/{owner.id}/max_establishment_punctuation",
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 200
    data = response.json()
    assert data["name"] == ""
    assert data["mean"] == 0.0


# Tests for tourist access denied
@pytest.mark.asyncio
async def test_statistics_tourist_denied(
    client: AsyncClient, tourist_user, owner_user
):
    """Test that tourists cannot access owner statistics."""
    owner = owner_user["owner"]
    tourist_token = tourist_user["token"]

    response = await client.get(
        f"/api/v1/ownersstatistics/{owner.id}/total_agencies",
        headers={"Authorization": f"Bearer {tourist_token}"},
    )

    assert response.status_code == 403
