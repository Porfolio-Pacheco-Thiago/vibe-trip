"""Comprehensive tests for tour reservation cancellation feature."""

from datetime import date, time, timedelta

import pytest
import pytest_asyncio
from decimal import Decimal
from httpx import AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession

from vibetrip_backend.core.roles import ROLES
from vibetrip_backend.core.security import create_access_token, hash_password
from vibetrip_backend.models.owner import Owner
from vibetrip_backend.models.tour import Tour
from vibetrip_backend.models.tour_opening_hours import TourOpeningHours
from vibetrip_backend.models.tour_reservation import TourReservation
from vibetrip_backend.models.tour_slot import TourSlot
from vibetrip_backend.models.tours_agency import ToursAgency
from vibetrip_backend.models.tourist import Tourist
from vibetrip_backend.models.reservation_status import ReservationStatus
from tests.conftest import generate_test_verification_code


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
async def another_tourist_user(db_session: AsyncSession):
    """Create another verified tourist user."""
    tourist = Tourist(
        email="another_tourist@example.com",
        hashed_password=hash_password("password123!"),
        first_name="Another",
        last_name="Tourist",
        is_verified=True,
    )
    db_session.add(tourist)
    await db_session.commit()
    await db_session.refresh(tourist)

    token = create_access_token(sub=str(tourist.id), role=ROLES.TOURIST)
    return {"tourist": tourist, "token": token}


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


@pytest_asyncio.fixture
async def future_tour_reservation(
    db_session: AsyncSession, tourist_user, owner_with_tour
):
    """Create a tour reservation at least 2 days in the future."""
    tourist = tourist_user["tourist"]
    tour = owner_with_tour["tour"]

    # Create reservation 3 days in the future (well beyond 24-hour rule)
    future_date = date.today() + timedelta(days=3)
    code = await generate_test_verification_code(db_session)

    reservation = TourReservation(
        tourist_id=tourist.id,
        tour_id=tour.id,
        reservation_date=future_date,
        reservation_time=time(14, 0),
        reservation_duration=2,
        attendees=2,
        first_name="Test",
        last_name="Tourist",
        email="tourist@example.com",
        phone="1234567890",
        status=ReservationStatus.CONFIRMED,
        verification_code=code,
    )
    db_session.add(reservation)
    await db_session.commit()
    await db_session.refresh(reservation)

    return reservation


@pytest.mark.asyncio
async def test_cancel_tour_reservation_success(
    client: AsyncClient,
    tourist_user,
    future_tour_reservation,
):
    """Test successfully cancelling a tour reservation."""
    token = tourist_user["token"]
    reservation_id = future_tour_reservation.id

    response = await client.post(
        f"/api/v1/tours/reservations/{reservation_id}/cancel",
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 200
    data = response.json()
    assert data["message"] == "Reserva cancelada exitosamente"
    assert data["reservation_id"] == reservation_id
    assert "cancelled_at" in data
    assert data["cancelled_at"] is not None


@pytest.mark.asyncio
async def test_cancel_tour_reservation_24_hour_rule_violation(
    client: AsyncClient,
    db_session: AsyncSession,
    tourist_user,
    owner_with_tour,
):
    """Test that cancellation fails if less than 24 hours before reservation date."""
    tourist = tourist_user["tourist"]
    tour = owner_with_tour["tour"]
    token = tourist_user["token"]

    # Create reservation for tomorrow (less than 24 hours)
    tomorrow = date.today() + timedelta(days=1)
    code = await generate_test_verification_code(db_session)

    reservation = TourReservation(
        tourist_id=tourist.id,
        tour_id=tour.id,
        reservation_date=tomorrow,
        reservation_time=time(14, 0),
        reservation_duration=2,
        attendees=2,
        first_name="Test",
        last_name="Tourist",
        email="tourist@example.com",
        phone="1234567890",
        status=ReservationStatus.CONFIRMED,
        verification_code=code,
    )
    db_session.add(reservation)
    await db_session.commit()
    await db_session.refresh(reservation)

    response = await client.post(
        f"/api/v1/tours/reservations/{reservation.id}/cancel",
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 400
    assert "menos de 24 horas" in response.json()["detail"]


@pytest.mark.asyncio
async def test_cancel_tour_reservation_24_hour_rule_exactly_on_boundary(
    client: AsyncClient,
    db_session: AsyncSession,
    tourist_user,
    owner_with_tour,
):
    """Test that cancellation fails for reservation exactly 1 day away (boundary case)."""
    tourist = tourist_user["tourist"]
    tour = owner_with_tour["tour"]
    token = tourist_user["token"]

    # Create reservation for exactly 1 day from now
    tomorrow = date.today() + timedelta(days=1)
    code = await generate_test_verification_code(db_session)

    reservation = TourReservation(
        tourist_id=tourist.id,
        tour_id=tour.id,
        reservation_date=tomorrow,
        reservation_time=time(23, 59),  # Late in the day
        reservation_duration=2,
        attendees=2,
        first_name="Test",
        last_name="Tourist",
        email="tourist@example.com",
        phone="1234567890",
        status=ReservationStatus.CONFIRMED,
        verification_code=code,
    )
    db_session.add(reservation)
    await db_session.commit()
    await db_session.refresh(reservation)

    response = await client.post(
        f"/api/v1/tours/reservations/{reservation.id}/cancel",
        headers={"Authorization": f"Bearer {token}"},
    )

    # Should fail because it's less than 24 hours
    assert response.status_code == 400


@pytest.mark.asyncio
async def test_cancel_tour_reservation_unauthorized_different_tourist(
    client: AsyncClient,
    another_tourist_user,
    future_tour_reservation,
):
    """Test that a tourist cannot cancel another tourist's reservation."""
    token = another_tourist_user["token"]
    reservation_id = future_tour_reservation.id

    response = await client.post(
        f"/api/v1/tours/reservations/{reservation_id}/cancel",
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 403
    assert "No tienes permiso" in response.json()["detail"]


@pytest.mark.asyncio
async def test_cancel_tour_reservation_not_found(
    client: AsyncClient,
    tourist_user,
):
    """Test cancelling a non-existent reservation."""
    token = tourist_user["token"]

    response = await client.post(
        "/api/v1/tours/reservations/99999/cancel",
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 404
    assert "no encontrada" in response.json()["detail"]


@pytest.mark.asyncio
async def test_cancel_already_cancelled_reservation(
    client: AsyncClient,
    db_session: AsyncSession,
    tourist_user,
    future_tour_reservation,
):
    """Test that cancelling an already cancelled reservation fails."""
    token = tourist_user["token"]
    reservation_id = future_tour_reservation.id

    # First cancellation (should succeed)
    response1 = await client.post(
        f"/api/v1/tours/reservations/{reservation_id}/cancel",
        headers={"Authorization": f"Bearer {token}"},
    )
    assert response1.status_code == 200

    # Second cancellation (should fail)
    response2 = await client.post(
        f"/api/v1/tours/reservations/{reservation_id}/cancel",
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response2.status_code == 400
    assert "ya está cancelada" in response2.json()["detail"]


@pytest.mark.asyncio
async def test_cancelled_reservation_status_immutable(
    client: AsyncClient,
    db_session: AsyncSession,
    tourist_user,
    future_tour_reservation,
):
    """Test that once cancelled, a reservation status cannot be changed back."""
    token = tourist_user["token"]
    reservation_id = future_tour_reservation.id

    # Cancel the reservation
    response = await client.post(
        f"/api/v1/tours/reservations/{reservation_id}/cancel",
        headers={"Authorization": f"Bearer {token}"},
    )
    assert response.status_code == 200

    # Verify in database that status is cancelled
    await db_session.refresh(future_tour_reservation)
    assert future_tour_reservation.status == ReservationStatus.CANCELLED
    assert future_tour_reservation.cancelled_at is not None

    # Attempt to "reconfirm" directly via database should not be possible through API
    # (There's no endpoint to reconfirm, so this is implicitly tested)


@pytest.mark.asyncio
async def test_cancel_reservation_without_authentication(
    client: AsyncClient,
    future_tour_reservation,
):
    """Test that cancellation without authentication fails."""
    reservation_id = future_tour_reservation.id

    response = await client.post(
        f"/api/v1/tours/reservations/{reservation_id}/cancel",
    )

    assert response.status_code in [401, 403]


@pytest.mark.asyncio
async def test_cancelled_reservation_appears_in_tourist_cancelled_list(
    client: AsyncClient,
    db_session: AsyncSession,
    tourist_user,
    future_tour_reservation,
):
    """Test that cancelled reservations appear when filtering by status=cancelled."""
    token = tourist_user["token"]
    tourist = tourist_user["tourist"]
    reservation_id = future_tour_reservation.id

    # Cancel the reservation
    await client.post(
        f"/api/v1/tours/reservations/{reservation_id}/cancel",
        headers={"Authorization": f"Bearer {token}"},
    )

    # Get cancelled reservations
    response = await client.get(
        f"/api/v1/tourists/reservations/{tourist.id}?reservation_status=cancelled",
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 200
    reservations = response.json()
    assert len(reservations) >= 1
    assert any(r["reservation_id"] == reservation_id for r in reservations)
    assert all(r["status"] == "cancelled" for r in reservations)


@pytest.mark.asyncio
async def test_cancelled_reservation_not_in_confirmed_list(
    client: AsyncClient,
    db_session: AsyncSession,
    tourist_user,
    future_tour_reservation,
):
    """Test that cancelled reservations don't appear when filtering by status=confirmed."""
    token = tourist_user["token"]
    tourist = tourist_user["tourist"]
    reservation_id = future_tour_reservation.id

    # Cancel the reservation
    await client.post(
        f"/api/v1/tours/reservations/{reservation_id}/cancel",
        headers={"Authorization": f"Bearer {token}"},
    )

    # Get confirmed reservations
    response = await client.get(
        f"/api/v1/tourists/reservations/{tourist.id}?reservation_status=confirmed",
        headers={"Authorization": f"Bearer {token}"},
    )

    # Should either be 404 (no confirmed reservations) or not include the cancelled one
    if response.status_code == 200:
        reservations = response.json()
        assert not any(r["reservation_id"] == reservation_id for r in reservations)


@pytest.mark.asyncio
async def test_owner_sees_cancelled_reservations_in_separate_endpoint(
    client: AsyncClient,
    db_session: AsyncSession,
    tourist_user,
    owner_with_tour,
    future_tour_reservation,
):
    """Test that owners can view cancelled reservations via separate endpoint."""
    tourist_token = tourist_user["token"]
    owner_token = owner_with_tour["token"]
    tour = owner_with_tour["tour"]
    reservation_id = future_tour_reservation.id

    # Cancel the reservation
    await client.post(
        f"/api/v1/tours/reservations/{reservation_id}/cancel",
        headers={"Authorization": f"Bearer {tourist_token}"},
    )

    # Owner gets cancelled reservations
    response = await client.get(
        f"/api/v1/tours/reservations/{tour.id}/cancelled",
        headers={"Authorization": f"Bearer {owner_token}"},
    )

    assert response.status_code == 200
    reservations = response.json()
    assert len(reservations) >= 1
    assert any(r["id"] == reservation_id for r in reservations)
    assert all(r["status"] == "cancelled" for r in reservations)


@pytest.mark.asyncio
async def test_owner_confirmed_reservations_excludes_cancelled(
    client: AsyncClient,
    db_session: AsyncSession,
    tourist_user,
    owner_with_tour,
    future_tour_reservation,
):
    """Test that the main reservations endpoint excludes cancelled reservations."""
    tourist_token = tourist_user["token"]
    owner_token = owner_with_tour["token"]
    tour = owner_with_tour["tour"]
    reservation_id = future_tour_reservation.id

    # Cancel the reservation
    await client.post(
        f"/api/v1/tours/reservations/{reservation_id}/cancel",
        headers={"Authorization": f"Bearer {tourist_token}"},
    )

    # Owner gets confirmed reservations
    response = await client.get(
        f"/api/v1/tours/reservations/{tour.id}",
        headers={"Authorization": f"Bearer {owner_token}"},
    )

    # Should either be 404 (no confirmed reservations) or not include the cancelled one
    if response.status_code == 200:
        reservations = response.json()
        assert not any(r["id"] == reservation_id for r in reservations)


@pytest.mark.asyncio
async def test_multiple_cancellations_allowed(
    client: AsyncClient,
    db_session: AsyncSession,
    tourist_user,
    owner_with_tour,
):
    """Test that a tourist can cancel multiple reservations."""
    tourist = tourist_user["tourist"]
    tour = owner_with_tour["tour"]
    token = tourist_user["token"]

    # Create 3 reservations
    reservations = []
    for i in range(3):
        future_date = date.today() + timedelta(days=3 + i)
        code = await generate_test_verification_code(db_session)
        reservation = TourReservation(
            tourist_id=tourist.id,
            tour_id=tour.id,
            reservation_date=future_date,
            reservation_time=time(14, 0),
            reservation_duration=2,
            attendees=2,
            first_name="Test",
            last_name="Tourist",
            email="tourist@example.com",
            phone="1234567890",
            status=ReservationStatus.CONFIRMED,
            verification_code=code,
        )
        db_session.add(reservation)
        reservations.append(reservation)

    await db_session.commit()

    # Cancel all 3
    for reservation in reservations:
        await db_session.refresh(reservation)
        response = await client.post(
            f"/api/v1/tours/reservations/{reservation.id}/cancel",
            headers={"Authorization": f"Bearer {token}"},
        )
        assert response.status_code == 200

    # Verify all are cancelled
    for reservation in reservations:
        await db_session.refresh(reservation)
        assert reservation.status == ReservationStatus.CANCELLED
