"""Tests for statistics schemas."""

from datetime import date, datetime, time

import pytest

from vibetrip_backend.models.reservation_status import ReservationStatus
from vibetrip_backend.schemas.statistics import (
    BestReviewedEstablishment,
    CancelledAndConfirmedByEstablishment,
    DailyAtendees,
    MaxReservationHour,
    MeanReservationsForDay,
    ReservationOut,
)


class TestReservationOutSchema:
    """Tests for ReservationOut schema."""

    def test_reservation_out_creation(self):
        """Test creating a ReservationOut instance."""
        reservation = ReservationOut(
            id=1,
            reservation_date=date(2025, 12, 15),
            reservation_time=time(19, 0),
            reservation_duration=60,
            attendees=4,
            status=ReservationStatus.CONFIRMED,
        )

        assert reservation.id == 1
        assert reservation.reservation_date == date(2025, 12, 15)
        assert reservation.reservation_time == time(19, 0)
        assert reservation.reservation_duration == 60
        assert reservation.attendees == 4
        assert reservation.status == ReservationStatus.CONFIRMED
        assert reservation.cancelled_at is None

    def test_reservation_out_with_cancelled_at(self):
        """Test creating a cancelled ReservationOut instance."""
        cancelled_time = datetime(2025, 12, 10, 15, 30, 0)
        reservation = ReservationOut(
            id=2,
            reservation_date=date(2025, 12, 15),
            reservation_time=time(20, 0),
            reservation_duration=90,
            attendees=2,
            status=ReservationStatus.CANCELLED,
            cancelled_at=cancelled_time,
        )

        assert reservation.id == 2
        assert reservation.status == ReservationStatus.CANCELLED
        assert reservation.cancelled_at == cancelled_time

    def test_reservation_out_serialization(self):
        """Test ReservationOut serialization to dict."""
        reservation = ReservationOut(
            id=1,
            reservation_date=date(2025, 12, 15),
            reservation_time=time(19, 0),
            reservation_duration=60,
            attendees=4,
            status=ReservationStatus.CONFIRMED,
        )

        data = reservation.model_dump()
        assert data["id"] == 1
        assert data["attendees"] == 4


class TestCancelledAndConfirmedByEstablishment:
    """Tests for CancelledAndConfirmedByEstablishment schema."""

    def test_cancelled_and_confirmed_creation(self):
        """Test creating a CancelledAndConfirmedByEstablishment instance."""
        stats = CancelledAndConfirmedByEstablishment(
            establishment="Test Restaurant",
            confirmed=10,
            cancelled=2,
        )

        assert stats.establishment == "Test Restaurant"
        assert stats.confirmed == 10
        assert stats.cancelled == 2

    def test_cancelled_and_confirmed_serialization(self):
        """Test serialization to dict."""
        stats = CancelledAndConfirmedByEstablishment(
            establishment="Test Restaurant",
            confirmed=10,
            cancelled=2,
        )

        data = stats.model_dump()
        assert data["establishment"] == "Test Restaurant"
        assert data["confirmed"] == 10
        assert data["cancelled"] == 2


class TestMaxReservationHour:
    """Tests for MaxReservationHour schema."""

    def test_max_reservation_hour_creation(self):
        """Test creating a MaxReservationHour instance."""
        max_hour = MaxReservationHour(
            hour=19,
            reservations=25,
        )

        assert max_hour.hour == 19
        assert max_hour.reservations == 25

    def test_max_reservation_hour_serialization(self):
        """Test serialization to dict."""
        max_hour = MaxReservationHour(
            hour=19,
            reservations=25,
        )

        data = max_hour.model_dump()
        assert data["hour"] == 19
        assert data["reservations"] == 25


class TestMeanReservationsForDay:
    """Tests for MeanReservationsForDay schema."""

    def test_mean_reservations_for_day_creation(self):
        """Test creating a MeanReservationsForDay instance."""
        mean_res = MeanReservationsForDay(
            mean=5.5,
            total_days=10,
        )

        assert mean_res.mean == 5.5
        assert mean_res.total_days == 10

    def test_mean_reservations_for_day_zero(self):
        """Test creating a MeanReservationsForDay with zero values."""
        mean_res = MeanReservationsForDay(
            mean=0.0,
            total_days=0,
        )

        assert mean_res.mean == 0.0
        assert mean_res.total_days == 0


class TestBestReviewedEstablishment:
    """Tests for BestReviewedEstablishment schema."""

    def test_best_reviewed_establishment_creation(self):
        """Test creating a BestReviewedEstablishment instance."""
        establishment = BestReviewedEstablishment(
            name="Best Restaurant",
            mean=4.8,
        )

        assert establishment.name == "Best Restaurant"
        assert establishment.mean == 4.8

    def test_best_reviewed_establishment_with_null_mean(self):
        """Test creating a BestReviewedEstablishment with null mean."""
        establishment = BestReviewedEstablishment(
            name="New Restaurant",
        )

        assert establishment.name == "New Restaurant"
        assert establishment.mean is None

    def test_best_reviewed_establishment_explicit_null_mean(self):
        """Test creating a BestReviewedEstablishment with explicit null mean."""
        establishment = BestReviewedEstablishment(
            name="New Restaurant",
            mean=None,
        )

        assert establishment.name == "New Restaurant"
        assert establishment.mean is None


class TestDailyAtendees:
    """Tests for DailyAtendees schema."""

    def test_daily_atendees_creation(self):
        """Test creating a DailyAtendees instance."""
        daily = DailyAtendees(
            day=date(2025, 12, 15),
            atendees=45,
        )

        assert daily.day == date(2025, 12, 15)
        assert daily.atendees == 45

    def test_daily_atendees_serialization(self):
        """Test serialization to dict."""
        daily = DailyAtendees(
            day=date(2025, 12, 15),
            atendees=45,
        )

        data = daily.model_dump()
        assert data["day"] == date(2025, 12, 15)
        assert data["atendees"] == 45
