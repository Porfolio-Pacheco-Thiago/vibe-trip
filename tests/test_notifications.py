"""Tests for notification endpoints."""

import pytest
import pytest_asyncio
from httpx import AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession

from vibetrip_backend.core.roles import ROLES
from vibetrip_backend.core.security import create_access_token, hash_password
from vibetrip_backend.models.notification import (
    Notification,
    NotificationType,
    RelatedEntityType,
    UserType,
)
from vibetrip_backend.models.owner import Owner
from vibetrip_backend.models.tourist import Tourist


@pytest_asyncio.fixture
async def tourist_with_token(db_session: AsyncSession):
    """Create a tourist and return tourist object with auth token."""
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
async def owner_with_token(db_session: AsyncSession):
    """Create an owner and return owner object with auth token."""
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
async def tourist_notifications(tourist_with_token, db_session: AsyncSession):
    """Create test notifications for a tourist."""
    tourist = tourist_with_token["tourist"]

    notifications = [
        Notification(
            user_id=tourist.id,
            user_type=UserType.TOURIST,
            type=NotificationType.BOOKING_CREATED,
            title="Reserva creada",
            message="Tu reserva ha sido creada exitosamente",
            related_entity_id=1,
            related_entity_type=RelatedEntityType.BOOKING,
            is_read=False,
        ),
        Notification(
            user_id=tourist.id,
            user_type=UserType.TOURIST,
            type=NotificationType.BOOKING_CONFIRMED,
            title="Reserva confirmada",
            message="Tu reserva ha sido confirmada por el establecimiento",
            related_entity_id=1,
            related_entity_type=RelatedEntityType.BOOKING,
            is_read=False,
        ),
        Notification(
            user_id=tourist.id,
            user_type=UserType.TOURIST,
            type=NotificationType.REVIEW_RESPONSE,
            title="Respuesta a tu reseña",
            message="El establecimiento ha respondido a tu reseña",
            related_entity_id=1,
            related_entity_type=RelatedEntityType.REVIEW,
            is_read=True,
        ),
    ]

    for notification in notifications:
        db_session.add(notification)

    await db_session.commit()

    # Refresh all notifications
    for notification in notifications:
        await db_session.refresh(notification)

    return notifications


@pytest_asyncio.fixture
async def owner_notifications(owner_with_token, db_session: AsyncSession):
    """Create test notifications for an owner."""
    owner = owner_with_token["owner"]

    notifications = [
        Notification(
            user_id=owner.id,
            user_type=UserType.ESTABLISHMENT_OWNER,
            type=NotificationType.BOOKING_CREATED,
            title="Nueva reserva",
            message="Has recibido una nueva reserva",
            related_entity_id=1,
            related_entity_type=RelatedEntityType.BOOKING,
            is_read=False,
        ),
        Notification(
            user_id=owner.id,
            user_type=UserType.ESTABLISHMENT_OWNER,
            type=NotificationType.REVIEW_RECEIVED,
            title="Nueva reseña",
            message="Has recibido una nueva reseña",
            related_entity_id=1,
            related_entity_type=RelatedEntityType.REVIEW,
            is_read=False,
        ),
    ]

    for notification in notifications:
        db_session.add(notification)

    await db_session.commit()

    for notification in notifications:
        await db_session.refresh(notification)

    return notifications


# =============================================================================
# Tourist Notification Tests
# =============================================================================


class TestTouristNotifications:
    """Test suite for tourist notification endpoints."""

    @pytest.mark.asyncio
    async def test_get_notifications_empty(
        self, client: AsyncClient, tourist_with_token
    ):
        """Test getting notifications when none exist."""
        token = tourist_with_token["token"]

        response = await client.get(
            "/api/v1/tourists/notifications",
            headers={"Authorization": f"Bearer {token}"},
        )

        assert response.status_code == 200
        assert response.json() == []

    @pytest.mark.asyncio
    async def test_get_notifications(
        self, client: AsyncClient, tourist_with_token, tourist_notifications
    ):
        """Test getting all notifications."""
        token = tourist_with_token["token"]

        response = await client.get(
            "/api/v1/tourists/notifications",
            headers={"Authorization": f"Bearer {token}"},
        )

        assert response.status_code == 200
        data = response.json()
        assert len(data) == 3
        # Verify each notification has required fields
        for n in data:
            assert "id" in n
            assert "type" in n
            assert "title" in n
            assert "message" in n
            assert "is_read" in n
            assert "created_at" in n

    @pytest.mark.asyncio
    async def test_get_unread_notifications(
        self, client: AsyncClient, tourist_with_token, tourist_notifications
    ):
        """Test getting only unread notifications."""
        token = tourist_with_token["token"]

        response = await client.get(
            "/api/v1/tourists/notifications/unread",
            headers={"Authorization": f"Bearer {token}"},
        )

        assert response.status_code == 200
        data = response.json()
        assert len(data) == 2
        assert all(n["is_read"] is False for n in data)

    @pytest.mark.asyncio
    async def test_get_notification_counts(
        self, client: AsyncClient, tourist_with_token, tourist_notifications
    ):
        """Test getting notification counts."""
        token = tourist_with_token["token"]

        response = await client.get(
            "/api/v1/tourists/notifications/count",
            headers={"Authorization": f"Bearer {token}"},
        )

        assert response.status_code == 200
        data = response.json()
        assert data["total_count"] == 3
        assert data["unread_count"] == 2

    @pytest.mark.asyncio
    async def test_toggle_notification_read_status(
        self, client: AsyncClient, tourist_with_token, tourist_notifications
    ):
        """Test toggling notification read status."""
        token = tourist_with_token["token"]
        notification_id = tourist_notifications[0].id

        # Toggle from unread to read
        response = await client.patch(
            f"/api/v1/tourists/notifications/{notification_id}",
            headers={"Authorization": f"Bearer {token}"},
        )

        assert response.status_code == 200
        data = response.json()
        assert data["is_read"] is True
        assert data["changed"] is True

        # Toggle back to unread
        response = await client.patch(
            f"/api/v1/tourists/notifications/{notification_id}",
            headers={"Authorization": f"Bearer {token}"},
        )

        assert response.status_code == 200
        data = response.json()
        assert data["is_read"] is False
        assert data["changed"] is True

    @pytest.mark.asyncio
    async def test_toggle_notification_not_found(
        self, client: AsyncClient, tourist_with_token
    ):
        """Test toggling non-existent notification."""
        token = tourist_with_token["token"]

        response = await client.patch(
            "/api/v1/tourists/notifications/99999",
            headers={"Authorization": f"Bearer {token}"},
        )

        assert response.status_code == 404
        assert "no encontrada" in response.json()["detail"].lower()

    @pytest.mark.asyncio
    async def test_bulk_mark_read_all(
        self, client: AsyncClient, tourist_with_token, tourist_notifications
    ):
        """Test marking all notifications as read."""
        token = tourist_with_token["token"]

        response = await client.patch(
            "/api/v1/tourists/notifications/read",
            headers={"Authorization": f"Bearer {token}"},
            json={},
        )

        assert response.status_code == 200
        data = response.json()
        assert data["updated_count"] == 2  # Only 2 were unread

        # Verify all are now read
        response = await client.get(
            "/api/v1/tourists/notifications/count",
            headers={"Authorization": f"Bearer {token}"},
        )
        assert response.json()["unread_count"] == 0

    @pytest.mark.asyncio
    async def test_bulk_mark_read_specific(
        self, client: AsyncClient, tourist_with_token, tourist_notifications
    ):
        """Test marking specific notifications as read."""
        token = tourist_with_token["token"]
        notification_ids = [tourist_notifications[0].id]

        response = await client.patch(
            "/api/v1/tourists/notifications/read",
            headers={"Authorization": f"Bearer {token}"},
            json={"notification_ids": notification_ids},
        )

        assert response.status_code == 200
        data = response.json()
        assert data["updated_count"] == 1

    @pytest.mark.asyncio
    async def test_bulk_mark_unread(
        self, client: AsyncClient, tourist_with_token, tourist_notifications
    ):
        """Test marking notifications as unread."""
        token = tourist_with_token["token"]

        response = await client.patch(
            "/api/v1/tourists/notifications/unread",
            headers={"Authorization": f"Bearer {token}"},
            json={},
        )

        assert response.status_code == 200
        data = response.json()
        assert data["updated_count"] == 1  # Only 1 was read

    @pytest.mark.asyncio
    async def test_delete_notification(
        self, client: AsyncClient, tourist_with_token, tourist_notifications
    ):
        """Test deleting a notification."""
        token = tourist_with_token["token"]
        notification_id = tourist_notifications[0].id

        response = await client.delete(
            f"/api/v1/tourists/notifications/{notification_id}",
            headers={"Authorization": f"Bearer {token}"},
        )

        assert response.status_code == 200
        assert "exitosamente" in response.json()["message"].lower()

        # Verify it's gone
        response = await client.get(
            "/api/v1/tourists/notifications/count",
            headers={"Authorization": f"Bearer {token}"},
        )
        assert response.json()["total_count"] == 2

    @pytest.mark.asyncio
    async def test_delete_notification_not_found(
        self, client: AsyncClient, tourist_with_token
    ):
        """Test deleting non-existent notification."""
        token = tourist_with_token["token"]

        response = await client.delete(
            "/api/v1/tourists/notifications/99999",
            headers={"Authorization": f"Bearer {token}"},
        )

        assert response.status_code == 404

    @pytest.mark.asyncio
    async def test_pagination(
        self, client: AsyncClient, tourist_with_token, tourist_notifications
    ):
        """Test pagination parameters."""
        token = tourist_with_token["token"]

        # Test limit
        response = await client.get(
            "/api/v1/tourists/notifications?limit=1",
            headers={"Authorization": f"Bearer {token}"},
        )

        assert response.status_code == 200
        assert len(response.json()) == 1

        # Test offset
        response = await client.get(
            "/api/v1/tourists/notifications?offset=2",
            headers={"Authorization": f"Bearer {token}"},
        )

        assert response.status_code == 200
        assert len(response.json()) == 1  # Only 3 total, skip 2

    @pytest.mark.asyncio
    async def test_unauthorized_access(self, client: AsyncClient):
        """Test that endpoints require authentication."""
        response = await client.get("/api/v1/tourists/notifications")
        assert response.status_code == 401


# =============================================================================
# Owner Notification Tests
# =============================================================================


class TestOwnerNotifications:
    """Test suite for establishment owner notification endpoints."""

    @pytest.mark.asyncio
    async def test_get_notifications_empty(self, client: AsyncClient, owner_with_token):
        """Test getting notifications when none exist."""
        token = owner_with_token["token"]

        response = await client.get(
            "/api/v1/establishments/notifications",
            headers={"Authorization": f"Bearer {token}"},
        )

        assert response.status_code == 200
        assert response.json() == []

    @pytest.mark.asyncio
    async def test_get_notifications(
        self, client: AsyncClient, owner_with_token, owner_notifications
    ):
        """Test getting all notifications."""
        token = owner_with_token["token"]

        response = await client.get(
            "/api/v1/establishments/notifications",
            headers={"Authorization": f"Bearer {token}"},
        )

        assert response.status_code == 200
        data = response.json()
        assert len(data) == 2

    @pytest.mark.asyncio
    async def test_get_unread_notifications(
        self, client: AsyncClient, owner_with_token, owner_notifications
    ):
        """Test getting only unread notifications."""
        token = owner_with_token["token"]

        response = await client.get(
            "/api/v1/establishments/notifications/unread",
            headers={"Authorization": f"Bearer {token}"},
        )

        assert response.status_code == 200
        data = response.json()
        assert len(data) == 2
        assert all(n["is_read"] is False for n in data)

    @pytest.mark.asyncio
    async def test_get_notification_counts(
        self, client: AsyncClient, owner_with_token, owner_notifications
    ):
        """Test getting notification counts."""
        token = owner_with_token["token"]

        response = await client.get(
            "/api/v1/establishments/notifications/count",
            headers={"Authorization": f"Bearer {token}"},
        )

        assert response.status_code == 200
        data = response.json()
        assert data["total_count"] == 2
        assert data["unread_count"] == 2

    @pytest.mark.asyncio
    async def test_toggle_notification_read_status(
        self, client: AsyncClient, owner_with_token, owner_notifications
    ):
        """Test toggling notification read status."""
        token = owner_with_token["token"]
        notification_id = owner_notifications[0].id

        response = await client.patch(
            f"/api/v1/establishments/notifications/{notification_id}",
            headers={"Authorization": f"Bearer {token}"},
        )

        assert response.status_code == 200
        data = response.json()
        assert data["is_read"] is True
        assert data["changed"] is True

    @pytest.mark.asyncio
    async def test_bulk_mark_read_all(
        self, client: AsyncClient, owner_with_token, owner_notifications
    ):
        """Test marking all notifications as read."""
        token = owner_with_token["token"]

        response = await client.patch(
            "/api/v1/establishments/notifications/read",
            headers={"Authorization": f"Bearer {token}"},
            json={},
        )

        assert response.status_code == 200
        data = response.json()
        assert data["updated_count"] == 2

    @pytest.mark.asyncio
    async def test_delete_notification(
        self, client: AsyncClient, owner_with_token, owner_notifications
    ):
        """Test deleting a notification."""
        token = owner_with_token["token"]
        notification_id = owner_notifications[0].id

        response = await client.delete(
            f"/api/v1/establishments/notifications/{notification_id}",
            headers={"Authorization": f"Bearer {token}"},
        )

        assert response.status_code == 200

    @pytest.mark.asyncio
    async def test_unauthorized_access(self, client: AsyncClient):
        """Test that endpoints require authentication."""
        response = await client.get("/api/v1/establishments/notifications")
        assert response.status_code == 401


# =============================================================================
# Cross-User Access Tests
# =============================================================================


class TestNotificationIsolation:
    """Test suite for ensuring notification isolation between users."""

    @pytest.mark.asyncio
    async def test_tourist_cannot_access_owner_notifications(
        self, client: AsyncClient, tourist_with_token, owner_notifications
    ):
        """Test that tourists cannot access owner notification endpoints."""
        token = tourist_with_token["token"]

        # Tourist trying to access owner endpoints should get 403
        response = await client.get(
            "/api/v1/establishments/notifications",
            headers={"Authorization": f"Bearer {token}"},
        )

        assert response.status_code == 403

    @pytest.mark.asyncio
    async def test_owner_cannot_access_tourist_notifications(
        self, client: AsyncClient, owner_with_token, tourist_notifications
    ):
        """Test that owners cannot access tourist notification endpoints."""
        token = owner_with_token["token"]

        # Owner trying to access tourist endpoints should get 403
        response = await client.get(
            "/api/v1/tourists/notifications",
            headers={"Authorization": f"Bearer {token}"},
        )

        assert response.status_code == 403

    @pytest.mark.asyncio
    async def test_tourist_cannot_see_other_tourist_notifications(
        self, client: AsyncClient, tourist_with_token, tourist_notifications, db_session: AsyncSession
    ):
        """Test that a tourist cannot see another tourist's notifications."""
        # Create another tourist
        another_tourist = Tourist(
            email="another@example.com",
            hashed_password=hash_password("password123!"),
            first_name="Another",
            last_name="Tourist",
            is_verified=True,
        )
        db_session.add(another_tourist)
        await db_session.commit()
        await db_session.refresh(another_tourist)

        another_token = create_access_token(sub=str(another_tourist.id), role=ROLES.TOURIST)

        # The other tourist should not see the first tourist's notifications
        response = await client.get(
            "/api/v1/tourists/notifications",
            headers={"Authorization": f"Bearer {another_token}"},
        )

        assert response.status_code == 200
        assert response.json() == []

    @pytest.mark.asyncio
    async def test_tourist_cannot_toggle_other_user_notification(
        self, client: AsyncClient, tourist_with_token, owner_notifications, db_session: AsyncSession
    ):
        """Test that a tourist cannot toggle an owner's notification."""
        token = tourist_with_token["token"]
        notification_id = owner_notifications[0].id

        # Try to toggle an owner's notification as a tourist
        response = await client.patch(
            f"/api/v1/tourists/notifications/{notification_id}",
            headers={"Authorization": f"Bearer {token}"},
        )

        # Should return 404 because the notification doesn't belong to this tourist
        assert response.status_code == 404


# =============================================================================
# Integration Tests for Notification Creation via Events
# =============================================================================


class TestReviewResponseNotification:
    """Test that notifications are created when a review response is created."""

    @pytest.mark.asyncio
    async def test_review_response_creates_notification_for_tourist(
        self, client: AsyncClient, db_session: AsyncSession
    ):
        """Test that creating a review response sends a notification to the tourist."""
        from vibetrip_backend.models.restaurant import Restaurant
        from vibetrip_backend.models.restaurant_reservation import RestaurantReservation
        from vibetrip_backend.models.review import Review
        from vibetrip_backend.models.notification import Notification
        from datetime import date, time
        from sqlalchemy import select
        from tests.conftest import generate_test_verification_code

        # 1. Create Owner
        owner = Owner(
            email="owner_notif@example.com",
            hashed_password=hash_password("password123!"),
            name="Owner Name",
            is_verified=True,
        )
        db_session.add(owner)
        await db_session.commit()
        await db_session.refresh(owner)

        # 2. Create Restaurant
        restaurant = Restaurant(
            owner_id=owner.id,
            title="Test Restaurant",
            description="Description",
            country="Country",
            locality="Locality",
            place_id="place_id_notif",
            postal_code="12345",
            additional_info="Info",
            formatted_address="Address",
            latitude=0.0,
            longitude=0.0,
            contact_email="contact@example.com",
        )
        db_session.add(restaurant)
        await db_session.commit()
        await db_session.refresh(restaurant)

        # 3. Create Tourist
        tourist = Tourist(
            email="tourist_notif@example.com",
            hashed_password=hash_password("password123!"),
            first_name="First",
            last_name="Last",
            is_verified=True,
        )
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
            verification_code=code,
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
            restaurant_reservation_id=reservation.id,
        )
        db_session.add(review)
        await db_session.commit()
        await db_session.refresh(review)

        # 6. Create Response (this should trigger notification)
        owner_token = create_access_token(sub=str(owner.id), role=ROLES.OWNER)
        response = await client.post(
            f"/api/v1/reviews/{review.id}/response",
            json={"text": "Thank you for your review!"},
            headers={"Authorization": f"Bearer {owner_token}"},
        )

        assert response.status_code == 201

        # 7. Verify notification was created for the tourist
        tourist_token = create_access_token(sub=str(tourist.id), role=ROLES.TOURIST)
        notif_response = await client.get(
            "/api/v1/tourists/notifications",
            headers={"Authorization": f"Bearer {tourist_token}"},
        )

        assert notif_response.status_code == 200
        notifications = notif_response.json()
        assert len(notifications) >= 1

        # Find the review response notification
        review_response_notif = None
        for n in notifications:
            if n["type"] == "review_response":
                review_response_notif = n
                break

        assert review_response_notif is not None
        assert review_response_notif["related_entity_id"] == review.id
        assert review_response_notif["related_entity_type"] == "review"
        assert "reseña" in review_response_notif["title"].lower()
        assert review_response_notif["is_read"] is False


# =============================================================================
# Comprehensive Tests for All Notification Triggers
# =============================================================================


class TestReservationNotifications:
    """Test suite for reservation-related notifications."""

    @pytest.mark.asyncio
    async def test_restaurant_reservation_creates_tourist_notification(
        self, client: AsyncClient, db_session: AsyncSession
    ):
        """Test that creating a restaurant reservation sends notification to tourist."""
        from vibetrip_backend.models.restaurant import Restaurant
        from vibetrip_backend.models.restaurant_opening_hours import RestaurantOpeningHours
        from datetime import date, time as time_type
        from tests.conftest import generate_test_verification_code

        # Create Owner
        owner = Owner(
            email="owner_res_notif@example.com",
            hashed_password=hash_password("password123!"),
            name="Owner Name",
            is_verified=True,
        )
        db_session.add(owner)
        await db_session.commit()
        await db_session.refresh(owner)

        # Create Restaurant
        restaurant = Restaurant(
            owner_id=owner.id,
            title="Test Notif Restaurant",
            description="Description",
            country="Country",
            locality="Locality",
            place_id="place_id_res_notif",
            postal_code="12345",
            additional_info="Info",
            formatted_address="Address",
            latitude=0.0,
            longitude=0.0,
            contact_email="contact@example.com",
        )
        db_session.add(restaurant)
        await db_session.commit()
        await db_session.refresh(restaurant)

        # Create Opening Hours
        opening_hours = RestaurantOpeningHours(
            restaurant_id=restaurant.id,
            monday_open_hour=time_type(10, 0),
            monday_close_hour=time_type(22, 0),
            tuesday_open_hour=time_type(10, 0),
            tuesday_close_hour=time_type(22, 0),
            wednesday_open_hour=time_type(10, 0),
            wednesday_close_hour=time_type(22, 0),
            thursday_open_hour=time_type(10, 0),
            thursday_close_hour=time_type(22, 0),
            friday_open_hour=time_type(10, 0),
            friday_close_hour=time_type(22, 0),
            saturday_open_hour=time_type(10, 0),
            saturday_close_hour=time_type(22, 0),
            sunday_open_hour=time_type(10, 0),
            sunday_close_hour=time_type(22, 0),
            capacity=50,
            duration=1,
        )
        db_session.add(opening_hours)
        await db_session.commit()

        # Create Tourist
        tourist = Tourist(
            email="tourist_res_notif@example.com",
            hashed_password=hash_password("password123!"),
            first_name="First",
            last_name="Last",
            is_verified=True,
        )
        db_session.add(tourist)
        await db_session.commit()
        await db_session.refresh(tourist)

        tourist_token = create_access_token(sub=str(tourist.id), role=ROLES.TOURIST)

        # Create a reservation
        reservation_data = {
            "restaurant_id": restaurant.id,
            "reservation_date": "2025-12-20",
            "reservation_time": "12:00:00",
            "attendees": 2,
            "first_name": "First",
            "last_name": "Last",
            "email": "tourist@example.com",
            "phone": "1234567890",
        }

        response = await client.post(
            "/api/v1/restaurants/reservations",
            json=reservation_data,
            headers={"Authorization": f"Bearer {tourist_token}"},
        )

        assert response.status_code == 201

        # Check tourist notification
        notif_response = await client.get(
            "/api/v1/tourists/notifications",
            headers={"Authorization": f"Bearer {tourist_token}"},
        )
        assert notif_response.status_code == 200
        notifications = notif_response.json()

        booking_created_notif = next(
            (n for n in notifications if n["type"] == "booking_created"),
            None
        )
        assert booking_created_notif is not None
        assert "creada" in booking_created_notif["title"].lower()

    @pytest.mark.asyncio
    async def test_restaurant_reservation_creates_owner_notification(
        self, client: AsyncClient, db_session: AsyncSession
    ):
        """Test that creating a restaurant reservation sends notification to owner."""
        from vibetrip_backend.models.restaurant import Restaurant
        from vibetrip_backend.models.restaurant_opening_hours import RestaurantOpeningHours
        from datetime import time as time_type

        # Create Owner
        owner = Owner(
            email="owner_res_owner_notif@example.com",
            hashed_password=hash_password("password123!"),
            name="Owner Name",
            is_verified=True,
        )
        db_session.add(owner)
        await db_session.commit()
        await db_session.refresh(owner)

        # Create Restaurant
        restaurant = Restaurant(
            owner_id=owner.id,
            title="Test Owner Notif Restaurant",
            description="Description",
            country="Country",
            locality="Locality",
            place_id="place_id_owner_notif",
            postal_code="12345",
            additional_info="Info",
            formatted_address="Address",
            latitude=0.0,
            longitude=0.0,
            contact_email="contact@example.com",
        )
        db_session.add(restaurant)
        await db_session.commit()
        await db_session.refresh(restaurant)

        # Create Opening Hours
        opening_hours = RestaurantOpeningHours(
            restaurant_id=restaurant.id,
            monday_open_hour=time_type(10, 0),
            monday_close_hour=time_type(22, 0),
            tuesday_open_hour=time_type(10, 0),
            tuesday_close_hour=time_type(22, 0),
            wednesday_open_hour=time_type(10, 0),
            wednesday_close_hour=time_type(22, 0),
            thursday_open_hour=time_type(10, 0),
            thursday_close_hour=time_type(22, 0),
            friday_open_hour=time_type(10, 0),
            friday_close_hour=time_type(22, 0),
            saturday_open_hour=time_type(10, 0),
            saturday_close_hour=time_type(22, 0),
            sunday_open_hour=time_type(10, 0),
            sunday_close_hour=time_type(22, 0),
            capacity=50,
            duration=1,
        )
        db_session.add(opening_hours)
        await db_session.commit()

        # Create Tourist
        tourist = Tourist(
            email="tourist_owner_notif@example.com",
            hashed_password=hash_password("password123!"),
            first_name="First",
            last_name="Last",
            is_verified=True,
        )
        db_session.add(tourist)
        await db_session.commit()
        await db_session.refresh(tourist)

        tourist_token = create_access_token(sub=str(tourist.id), role=ROLES.TOURIST)
        owner_token = create_access_token(sub=str(owner.id), role=ROLES.OWNER)

        # Create a reservation
        reservation_data = {
            "restaurant_id": restaurant.id,
            "reservation_date": "2025-12-21",
            "reservation_time": "13:00:00",
            "attendees": 2,
            "first_name": "First",
            "last_name": "Last",
            "email": "tourist@example.com",
            "phone": "1234567890",
        }

        response = await client.post(
            "/api/v1/restaurants/reservations",
            json=reservation_data,
            headers={"Authorization": f"Bearer {tourist_token}"},
        )

        assert response.status_code == 201

        # Check owner notification
        notif_response = await client.get(
            "/api/v1/establishments/notifications",
            headers={"Authorization": f"Bearer {owner_token}"},
        )
        assert notif_response.status_code == 200
        notifications = notif_response.json()

        booking_created_notif = next(
            (n for n in notifications if n["type"] == "booking_created"),
            None
        )
        assert booking_created_notif is not None
        assert "nueva reserva" in booking_created_notif["title"].lower()


class TestReviewNotifications:
    """Test suite for review-related notifications."""

    @pytest.mark.asyncio
    async def test_restaurant_review_creates_owner_notification(
        self, client: AsyncClient, db_session: AsyncSession
    ):
        """Test that creating a restaurant review sends notification to owner."""
        from vibetrip_backend.models.restaurant import Restaurant
        from vibetrip_backend.models.restaurant_reservation import RestaurantReservation
        from datetime import date, time
        from tests.conftest import generate_test_verification_code

        # Create Owner
        owner = Owner(
            email="owner_review_notif@example.com",
            hashed_password=hash_password("password123!"),
            name="Owner Name",
            is_verified=True,
        )
        db_session.add(owner)
        await db_session.commit()
        await db_session.refresh(owner)

        # Create Restaurant
        restaurant = Restaurant(
            owner_id=owner.id,
            title="Test Review Notif Restaurant",
            description="Description",
            country="Country",
            locality="Locality",
            place_id="place_id_review_notif",
            postal_code="12345",
            additional_info="Info",
            formatted_address="Address",
            latitude=0.0,
            longitude=0.0,
            contact_email="contact@example.com",
        )
        db_session.add(restaurant)
        await db_session.commit()
        await db_session.refresh(restaurant)

        # Create Tourist
        tourist = Tourist(
            email="tourist_review_notif@example.com",
            hashed_password=hash_password("password123!"),
            first_name="First",
            last_name="Last",
            is_verified=True,
        )
        db_session.add(tourist)
        await db_session.commit()
        await db_session.refresh(tourist)

        # Create Reservation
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
            verification_code=code,
            verificated=True,
        )
        db_session.add(reservation)
        await db_session.commit()
        await db_session.refresh(reservation)

        tourist_token = create_access_token(sub=str(tourist.id), role=ROLES.TOURIST)
        owner_token = create_access_token(sub=str(owner.id), role=ROLES.OWNER)

        # Create a review
        review_data = {
            "title": "Great restaurant",
            "description": "Loved it!",
            "rating": 5,
            "restaurant_reservation_id": reservation.id,
        }

        response = await client.post(
            f"/api/v1/restaurants/{restaurant.id}/reviews",
            json=review_data,
            headers={"Authorization": f"Bearer {tourist_token}"},
        )

        assert response.status_code == 201

        # Check owner notification
        notif_response = await client.get(
            "/api/v1/establishments/notifications",
            headers={"Authorization": f"Bearer {owner_token}"},
        )
        assert notif_response.status_code == 200
        notifications = notif_response.json()

        review_received_notif = next(
            (n for n in notifications if n["type"] == "review_received"),
            None
        )
        assert review_received_notif is not None
        assert "nueva reseña" in review_received_notif["title"].lower()
