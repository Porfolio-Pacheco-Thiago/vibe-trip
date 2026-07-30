"""Tests for slot capacity calculation with cancelled reservations."""

from datetime import date, time, timedelta

import pytest
import pytest_asyncio
from decimal import Decimal
from httpx import AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession

from vibetrip_backend.core.roles import ROLES
from vibetrip_backend.core.security import create_access_token, hash_password
from vibetrip_backend.models.owner import Owner
from vibetrip_backend.models.restaurant import Restaurant
from vibetrip_backend.models.restaurant_opening_hours import RestaurantOpeningHours
from vibetrip_backend.models.restaurant_reservation import RestaurantReservation
from vibetrip_backend.models.restaurant_slot import RestaurantSlot
from vibetrip_backend.models.tour import Tour
from vibetrip_backend.models.tour_opening_hours import TourOpeningHours
from vibetrip_backend.models.tour_reservation import TourReservation
from vibetrip_backend.models.tour_slot import TourSlot
from vibetrip_backend.models.tours_agency import ToursAgency
from vibetrip_backend.models.tourist import Tourist
from vibetrip_backend.models.reservation_status import ReservationStatus
from tests.conftest import generate_test_verification_code


@pytest.mark.asyncio
async def test_cancelled_tour_reservations_dont_reduce_slot_capacity(
    client: AsyncClient, db_session: AsyncSession
):
    """Test that cancelled tour reservations don't count toward slot capacity."""
    # Create owner and tour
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
        title="Test Agency",
        description="Test",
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
        title="Test Tour",
        description="Test",
        price=Decimal("29.99"),
        capacity=20,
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

    # Create availability
    availability = TourOpeningHours(
        tour_id=tour.id,
        capacity=20,
        duration=2,
        monday_open_hour=time(9, 0),
        monday_close_hour=time(17, 0),
    )
    db_session.add(availability)
    await db_session.commit()

    # Create tourist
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

    # Create a confirmed reservation (5 attendees)
    test_date = date(2025, 11, 17)  # A Monday

    # First, create the tour slot for this date/time
    tour_slot = TourSlot(
        tour_id=tour.id,
        slot_date=test_date,
        start_time=time(9, 0),
        current_capacity=20,  # Initial capacity
        duration=2
    )
    db_session.add(tour_slot)
    await db_session.commit()

    code1 = await generate_test_verification_code(db_session)
    confirmed_reservation = TourReservation(
        tourist_id=tourist.id,
        tour_id=tour.id,
        reservation_date=test_date,
        reservation_time=time(9, 0),
        reservation_duration=2,
        attendees=5,
        first_name="Test",
        last_name="Tourist",
        email="tourist@example.com",
        phone="1234567890",
        status=ReservationStatus.CONFIRMED,
        verification_code=code1,
    )
    db_session.add(confirmed_reservation)

    # Decrement slot capacity for confirmed reservation
    tour_slot.current_capacity -= 5

    # Create a cancelled reservation (10 attendees - should NOT count)
    code2 = await generate_test_verification_code(db_session)
    cancelled_reservation = TourReservation(
        tourist_id=tourist.id,
        tour_id=tour.id,
        reservation_date=test_date,
        reservation_time=time(9, 0),
        reservation_duration=2,
        attendees=10,
        first_name="Test",
        last_name="Tourist",
        email="tourist@example.com",
        phone="1234567890",
        status=ReservationStatus.CANCELLED,
        verification_code=code2,
    )
    db_session.add(cancelled_reservation)
    # Do NOT decrement slot capacity for cancelled reservation
    await db_session.commit()

    # Check slots - should show 15 available (20 - 5 confirmed, ignoring 10 cancelled)
    response = await client.get(f"/api/v1/tours/{tour.id}/availability/slots?date={test_date}")

    assert response.status_code == 200
    slots = response.json()

    # Find the 9:00 slot
    slot_9am = next((s for s in slots if s["start_time"] == "09:00:00"), None)
    assert slot_9am is not None
    # Should have 15 capacity (20 total - 5 from confirmed reservation)
    # The cancelled reservation with 10 attendees should NOT reduce capacity
    assert slot_9am["capacity"] == 15


@pytest.mark.asyncio
async def test_cancelled_restaurant_reservations_dont_reduce_slot_capacity(
    client: AsyncClient, db_session: AsyncSession
):
    """Test that cancelled restaurant reservations don't count toward slot capacity."""
    # Create owner and restaurant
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
        capacity=30,
        contact_email="restaurant@example.com",
        country="Argentina",
        locality="Buenos Aires",
        place_id="ChIJvQz5TjvKvJURh47oiC6Bs6A",
        postal_code="C1002",
        additional_info="Near park",
        formatted_address="Av. Santa Fe 1234, Buenos Aires",
        latitude=-34.5975,
        longitude=-58.3817,
    )
    db_session.add(restaurant)
    await db_session.commit()
    await db_session.refresh(restaurant)

    # Create availability
    availability = RestaurantOpeningHours(
        restaurant_id=restaurant.id,
        capacity=30,
        duration=1,
        monday_open_hour=time(18, 0),
        monday_close_hour=time(23, 0),
    )
    db_session.add(availability)
    await db_session.commit()

    # Create tourist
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

    # Create confirmed reservation (8 attendees)
    test_date = date(2025, 11, 17)  # A Monday

    # First, create the restaurant slot for this date/time
    restaurant_slot = RestaurantSlot(
        restaurant_id=restaurant.id,
        slot_date=test_date,
        start_time=time(19, 0),
        current_capacity=30,  # Initial capacity
        duration=1
    )
    db_session.add(restaurant_slot)
    await db_session.commit()

    code1 = await generate_test_verification_code(db_session)
    confirmed_reservation = RestaurantReservation(
        user_id=tourist.id,
        restaurant_id=restaurant.id,
        reservation_date=test_date,
        reservation_time=time(19, 0),
        reservation_duration=1,
        attendees=8,
        first_name="Test",
        last_name="Tourist",
        email="tourist@example.com",
        phone="1234567890",
        status=ReservationStatus.CONFIRMED,
        verification_code=code1,
    )
    db_session.add(confirmed_reservation)

    # Decrement slot capacity for confirmed reservation
    restaurant_slot.current_capacity -= 8

    # Create cancelled reservation (12 attendees - should NOT count)
    code2 = await generate_test_verification_code(db_session)
    cancelled_reservation = RestaurantReservation(
        user_id=tourist.id,
        restaurant_id=restaurant.id,
        reservation_date=test_date,
        reservation_time=time(19, 0),
        reservation_duration=1,
        attendees=12,
        first_name="Test",
        last_name="Tourist",
        email="tourist@example.com",
        phone="1234567890",
        status=ReservationStatus.CANCELLED,
        verification_code=code2,
    )
    db_session.add(cancelled_reservation)
    # Do NOT decrement slot capacity for cancelled reservation
    await db_session.commit()

    # Check slots - should show 22 available (30 - 8 confirmed, ignoring 12 cancelled)
    response = await client.get(f"/api/v1/restaurants/{restaurant.id}/availability/slots?date={test_date}")

    assert response.status_code == 200
    slots = response.json()

    # Find the 19:00 slot
    slot_19 = next((s for s in slots if s["start_time"] == "19:00:00"), None)
    assert slot_19 is not None
    # Should have 22 capacity (30 total - 8 from confirmed reservation)
    assert slot_19["capacity"] == 22


@pytest.mark.asyncio
async def test_cancelling_reservation_restores_slot_capacity(
    client: AsyncClient, db_session: AsyncSession
):
    """Test that cancelling a reservation frees up slot capacity on next slots request."""
    # Create owner and tour
    owner = Owner(
        email="owner@example.com",
        hashed_password=hash_password("password123!"),
        name="Test Owner",
        is_verified=True,
    )
    db_session.add(owner)
    await db_session.commit()

    agency = ToursAgency(
        owner_id=owner.id,
        title="Test Agency",
        description="Test",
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

    tour = Tour(
        agency_id=agency.id,
        title="Test Tour",
        description="Test",
        price=Decimal("29.99"),
        capacity=10,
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

    availability = TourOpeningHours(
        tour_id=tour.id,
        capacity=10,
        duration=2,
        tuesday_open_hour=time(10, 0),
        tuesday_close_hour=time(16, 0),
    )
    db_session.add(availability)
    await db_session.commit()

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

    # Create reservation for 3 days in future (7 attendees)
    future_date = date.today() + timedelta(days=3)
    # Ensure it's a Tuesday
    while future_date.weekday() != 1:  # 1 = Tuesday
        future_date += timedelta(days=1)

    # First, create the tour slot for this date/time
    tour_slot = TourSlot(
        tour_id=tour.id,
        slot_date=future_date,
        start_time=time(10, 0),
        current_capacity=10,  # Initial capacity
        duration=2
    )
    db_session.add(tour_slot)
    await db_session.commit()

    code = await generate_test_verification_code(db_session)
    reservation = TourReservation(
        tourist_id=tourist.id,
        tour_id=tour.id,
        reservation_date=future_date,
        reservation_time=time(10, 0),
        reservation_duration=2,
        attendees=7,
        first_name="Test",
        last_name="Tourist",
        email="tourist@example.com",
        phone="1234567890",
        status=ReservationStatus.CONFIRMED,
        verification_code=code,
    )
    db_session.add(reservation)

    # Decrement slot capacity for the reservation
    tour_slot.current_capacity -= 7

    await db_session.commit()
    await db_session.refresh(reservation)

    # Check slots before cancellation - should show 3 available (10 - 7)
    response1 = await client.get(f"/api/v1/tours/{tour.id}/availability/slots?date={future_date}")
    assert response1.status_code == 200
    slots1 = response1.json()
    slot_before = next((s for s in slots1 if s["start_time"] == "10:00:00"), None)
    assert slot_before["capacity"] == 3

    # Cancel the reservation
    cancel_response = await client.post(
        f"/api/v1/tours/reservations/{reservation.id}/cancel",
        headers={"Authorization": f"Bearer {token}"},
    )
    assert cancel_response.status_code == 200

    # Check slots after cancellation - should show 10 available (full capacity restored)
    response2 = await client.get(f"/api/v1/tours/{tour.id}/availability/slots?date={future_date}")
    assert response2.status_code == 200
    slots2 = response2.json()
    slot_after = next((s for s in slots2 if s["start_time"] == "10:00:00"), None)
    assert slot_after["capacity"] == 10


@pytest.mark.asyncio
async def test_cancelling_reservation_with_duration_mismatch_doesnt_restore_capacity(
    client: AsyncClient, db_session: AsyncSession
):
    """Test that cancelling a reservation doesn't restore capacity if slot duration has changed."""
    # Create owner and tour
    owner = Owner(
        email="owner@example.com",
        hashed_password=hash_password("password123!"),
        name="Test Owner",
        is_verified=True,
    )
    db_session.add(owner)
    await db_session.commit()

    agency = ToursAgency(
        owner_id=owner.id,
        title="Test Agency",
        description="Test",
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

    tour = Tour(
        agency_id=agency.id,
        title="Test Tour",
        description="Test",
        price=Decimal("29.99"),
        capacity=10,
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

    availability = TourOpeningHours(
        tour_id=tour.id,
        capacity=10,
        duration=2,
        wednesday_open_hour=time(10, 0),
        wednesday_close_hour=time(16, 0),
    )
    db_session.add(availability)
    await db_session.commit()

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

    # Create reservation for 3 days in future (7 attendees, duration=2)
    future_date = date.today() + timedelta(days=3)
    # Ensure it's a Wednesday
    while future_date.weekday() != 2:  # 2 = Wednesday
        future_date += timedelta(days=1)

    # Create the tour slot for this date/time with duration=2
    tour_slot = TourSlot(
        tour_id=tour.id,
        slot_date=future_date,
        start_time=time(10, 0),
        current_capacity=10,  # Initial capacity
        duration=2
    )
    db_session.add(tour_slot)
    await db_session.commit()

    code = await generate_test_verification_code(db_session)
    reservation = TourReservation(
        tourist_id=tourist.id,
        tour_id=tour.id,
        reservation_date=future_date,
        reservation_time=time(10, 0),
        reservation_duration=2,
        attendees=7,
        first_name="Test",
        last_name="Tourist",
        email="tourist@example.com",
        phone="1234567890",
        status=ReservationStatus.CONFIRMED,
        verification_code=code,
    )
    db_session.add(reservation)

    # Decrement slot capacity for the reservation
    tour_slot.current_capacity -= 7

    await db_session.commit()
    await db_session.refresh(reservation)

    # Now simulate that availability changed - slot duration changed to 3
    # Delete the old slot and create a new one with different duration
    await db_session.delete(tour_slot)
    await db_session.commit()

    new_slot = TourSlot(
        tour_id=tour.id,
        slot_date=future_date,
        start_time=time(10, 0),
        current_capacity=10,  # Reset to full capacity with new duration
        duration=3  # Changed from 2 to 3
    )
    db_session.add(new_slot)
    await db_session.commit()

    # Cancel the reservation (which has duration=2)
    cancel_response = await client.post(
        f"/api/v1/tours/reservations/{reservation.id}/cancel",
        headers={"Authorization": f"Bearer {token}"},
    )
    assert cancel_response.status_code == 200

    # Check that the slot capacity was NOT restored
    # because the durations don't match (reservation has duration=2, slot has duration=3)
    await db_session.refresh(new_slot)
    assert new_slot.current_capacity == 10  # Still at full capacity, not 17 (10 + 7)


@pytest.mark.asyncio
async def test_cancelling_reservation_without_matching_slot_succeeds(
    client: AsyncClient, db_session: AsyncSession
):
    """Test that cancelling a reservation succeeds even if there's no matching slot."""
    # Create owner and restaurant
    owner = Owner(
        email="owner@example.com",
        hashed_password=hash_password("password123!"),
        name="Test Owner",
        is_verified=True,
    )
    db_session.add(owner)
    await db_session.commit()

    restaurant = Restaurant(
        owner_id=owner.id,
        title="Test Restaurant",
        description="A great place",
        capacity=30,
        contact_email="restaurant@example.com",
        country="Argentina",
        locality="Buenos Aires",
        place_id="ChIJvQz5TjvKvJURh47oiC6Bs6A",
        postal_code="C1002",
        additional_info="Near park",
        formatted_address="Av. Santa Fe 1234, Buenos Aires",
        latitude=-34.5975,
        longitude=-58.3817,
    )
    db_session.add(restaurant)
    await db_session.commit()

    availability = RestaurantOpeningHours(
        restaurant_id=restaurant.id,
        capacity=30,
        duration=1,
        thursday_open_hour=time(18, 0),
        thursday_close_hour=time(23, 0),
    )
    db_session.add(availability)
    await db_session.commit()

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

    # Create reservation for 3 days in future
    future_date = date.today() + timedelta(days=3)
    # Ensure it's a Thursday
    while future_date.weekday() != 3:  # 3 = Thursday
        future_date += timedelta(days=1)

    # Create the restaurant slot for this date/time
    restaurant_slot = RestaurantSlot(
        restaurant_id=restaurant.id,
        slot_date=future_date,
        start_time=time(19, 0),
        current_capacity=30,
        duration=1
    )
    db_session.add(restaurant_slot)
    await db_session.commit()

    code = await generate_test_verification_code(db_session)
    reservation = RestaurantReservation(
        user_id=tourist.id,
        restaurant_id=restaurant.id,
        reservation_date=future_date,
        reservation_time=time(19, 0),
        reservation_duration=1,
        attendees=5,
        first_name="Test",
        last_name="Tourist",
        email="tourist@example.com",
        phone="1234567890",
        status=ReservationStatus.CONFIRMED,
        verification_code=code,
    )
    db_session.add(reservation)

    # Decrement slot capacity for the reservation
    restaurant_slot.current_capacity -= 5

    await db_session.commit()
    await db_session.refresh(reservation)

    # Delete the slot entirely (simulating that availability no longer matches)
    await db_session.delete(restaurant_slot)
    await db_session.commit()

    # Cancel the reservation - should succeed even without a matching slot
    cancel_response = await client.post(
        f"/api/v1/restaurants/reservations/{reservation.id}/cancel",
        headers={"Authorization": f"Bearer {token}"},
    )
    assert cancel_response.status_code == 200
    
    # Verify the reservation was cancelled
    await db_session.refresh(reservation)
    assert reservation.status == ReservationStatus.CANCELLED
    assert reservation.cancelled_at is not None


@pytest.mark.asyncio
async def test_multiple_reservations_cancellation_affects_slot_correctly(
    client: AsyncClient, db_session: AsyncSession
):
    """Test that cancelling multiple reservations for the same slot restores capacity correctly."""
    # Create owner and tour
    owner = Owner(
        email="owner@example.com",
        hashed_password=hash_password("password123!"),
        name="Test Owner",
        is_verified=True,
    )
    db_session.add(owner)
    await db_session.commit()

    agency = ToursAgency(
        owner_id=owner.id,
        title="Test Agency",
        description="Test",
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

    tour = Tour(
        agency_id=agency.id,
        title="Test Tour",
        description="Test",
        price=Decimal("29.99"),
        capacity=20,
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

    availability = TourOpeningHours(
        tour_id=tour.id,
        capacity=20,
        duration=2,
        friday_open_hour=time(10, 0),
        friday_close_hour=time(16, 0),
    )
    db_session.add(availability)
    await db_session.commit()

    # Create two tourists
    tourist1 = Tourist(
        email="tourist1@example.com",
        hashed_password=hash_password("password123!"),
        first_name="Test1",
        last_name="Tourist",
        is_verified=True,
    )
    tourist2 = Tourist(
        email="tourist2@example.com",
        hashed_password=hash_password("password123!"),
        first_name="Test2",
        last_name="Tourist",
        is_verified=True,
    )
    db_session.add(tourist1)
    db_session.add(tourist2)
    await db_session.commit()
    await db_session.refresh(tourist1)
    await db_session.refresh(tourist2)

    token1 = create_access_token(sub=str(tourist1.id), role=ROLES.TOURIST)
    token2 = create_access_token(sub=str(tourist2.id), role=ROLES.TOURIST)

    # Create reservations for 3 days in future
    future_date = date.today() + timedelta(days=3)
    # Ensure it's a Friday
    while future_date.weekday() != 4:  # 4 = Friday
        future_date += timedelta(days=1)

    # Create the tour slot for this date/time
    tour_slot = TourSlot(
        tour_id=tour.id,
        slot_date=future_date,
        start_time=time(10, 0),
        current_capacity=20,
        duration=2
    )
    db_session.add(tour_slot)
    await db_session.commit()

    # Create first reservation (5 attendees)
    code1 = await generate_test_verification_code(db_session)
    reservation1 = TourReservation(
        tourist_id=tourist1.id,
        tour_id=tour.id,
        reservation_date=future_date,
        reservation_time=time(10, 0),
        reservation_duration=2,
        attendees=5,
        first_name="Test1",
        last_name="Tourist",
        email="tourist1@example.com",
        phone="1234567890",
        status=ReservationStatus.CONFIRMED,
        verification_code=code1,
    )
    db_session.add(reservation1)
    tour_slot.current_capacity -= 5

    # Create second reservation (7 attendees)
    code2 = await generate_test_verification_code(db_session)
    reservation2 = TourReservation(
        tourist_id=tourist2.id,
        tour_id=tour.id,
        reservation_date=future_date,
        reservation_time=time(10, 0),
        reservation_duration=2,
        attendees=7,
        first_name="Test2",
        last_name="Tourist",
        email="tourist2@example.com",
        phone="1234567890",
        status=ReservationStatus.CONFIRMED,
        verification_code=code2,
    )
    db_session.add(reservation2)
    tour_slot.current_capacity -= 7

    await db_session.commit()
    await db_session.refresh(reservation1)
    await db_session.refresh(reservation2)

    # Check initial capacity: 20 - 5 - 7 = 8
    response1 = await client.get(f"/api/v1/tours/{tour.id}/availability/slots?date={future_date}")
    assert response1.status_code == 200
    slots1 = response1.json()
    slot_initial = next((s for s in slots1 if s["start_time"] == "10:00:00"), None)
    assert slot_initial["capacity"] == 8

    # Cancel first reservation (5 attendees)
    cancel_response1 = await client.post(
        f"/api/v1/tours/reservations/{reservation1.id}/cancel",
        headers={"Authorization": f"Bearer {token1}"},
    )
    assert cancel_response1.status_code == 200

    # Check capacity after first cancellation: 8 + 5 = 13
    response2 = await client.get(f"/api/v1/tours/{tour.id}/availability/slots?date={future_date}")
    assert response2.status_code == 200
    slots2 = response2.json()
    slot_after_first = next((s for s in slots2 if s["start_time"] == "10:00:00"), None)
    assert slot_after_first["capacity"] == 13

    # Cancel second reservation (7 attendees)
    cancel_response2 = await client.post(
        f"/api/v1/tours/reservations/{reservation2.id}/cancel",
        headers={"Authorization": f"Bearer {token2}"},
    )
    assert cancel_response2.status_code == 200

    # Check capacity after second cancellation: 13 + 7 = 20 (full capacity restored)
    response3 = await client.get(f"/api/v1/tours/{tour.id}/availability/slots?date={future_date}")
    assert response3.status_code == 200
    slots3 = response3.json()
    slot_after_second = next((s for s in slots3 if s["start_time"] == "10:00:00"), None)
    assert slot_after_second["capacity"] == 20
