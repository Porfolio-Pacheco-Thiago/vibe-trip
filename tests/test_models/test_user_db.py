"""Comprehensive tests for BaseUser-derived models (Tourist and Establishment)."""

import pytest
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from vibetrip_backend.models.establishment import Establishment
from vibetrip_backend.models.tourist import Tourist


# Parametrize tests to run for both Tourist and Establishment
@pytest.mark.parametrize("user_model,user_data_fixture", [
    (Tourist, "valid_tourist_db_data"),
    (Establishment, "valid_establishment_db_data"),
])
class TestBaseUserModelDatabaseCreation:
    """Test BaseUser-derived model database creation with various data scenarios."""

    @pytest.mark.asyncio
    async def test_create_user_with_valid_data(self, db_session: AsyncSession, user_model, user_data_fixture, request):
        """Test creating a user with valid data."""
        user_data = request.getfixturevalue(user_data_fixture)
        user = user_model(**user_data)
        db_session.add(user)
        await db_session.commit()
        await db_session.refresh(user)

        assert user.id is not None
        assert user.email == user_data["email"]
        assert user.hashed_password == user_data["hashed_password"]

    @pytest.mark.asyncio
    async def test_create_multiple_users(self, db_session: AsyncSession, user_model, user_data_fixture):
        """Test creating multiple users with different emails."""
        model_name = user_model.__name__.lower()
        users_db_data = [
            {"email": f"{model_name}1@example.com", "hashed_password": "hash1"},
            {"email": f"{model_name}2@example.com", "hashed_password": "hash2"},
            {"email": f"{model_name}3@example.com", "hashed_password": "hash3"}
        ]

        created_users = []
        for data in users_db_data:
            user = user_model(**data)
            db_session.add(user)
            created_users.append(user)

        await db_session.commit()

        for i, user in enumerate(created_users):
            await db_session.refresh(user)
            assert user.id is not None
            assert user.email == users_db_data[i]["email"]
            assert user.hashed_password == users_db_data[i]["hashed_password"]


@pytest.mark.parametrize("user_model,user_data_fixture", [
    (Tourist, "valid_tourist_db_data"),
    (Establishment, "valid_establishment_db_data"),
])
class TestBaseUserModelDatabaseValidation:
    """Test BaseUser-derived model database-level validation and constraints."""

    @pytest.mark.asyncio
    async def test_database_email_uniqueness_constraint(self, db_session: AsyncSession, user_model, user_data_fixture, request):
        """Test database-level email uniqueness constraint raises IntegrityError."""
        user_data = request.getfixturevalue(user_data_fixture)
        
        # First user should save successfully
        user1 = user_model(**user_data)
        db_session.add(user1)
        await db_session.commit()

        # Second user with same email should raise IntegrityError
        user2_data = user_data.copy()
        user2 = user_model(**user2_data)
        db_session.add(user2)
        
        with pytest.raises(IntegrityError):
            await db_session.commit()

    @pytest.mark.asyncio 
    async def test_database_required_email_field_validation(self, db_session: AsyncSession, user_model, user_data_fixture):
        """Test database-level required email field constraint."""
        # Test missing email should raise IntegrityError
        with pytest.raises(IntegrityError):
            user_no_email = user_model(hashed_password="valid_password")
            db_session.add(user_no_email)
            await db_session.commit()

    @pytest.mark.asyncio 
    async def test_database_required_password_field_validation(self, db_session: AsyncSession, user_model, user_data_fixture):
        """Test database-level required password field constraint."""
        # Test missing password should raise IntegrityError
        with pytest.raises(IntegrityError):
            user_no_password = user_model(email="test@example.com")
            db_session.add(user_no_password)
            await db_session.commit()

    @pytest.mark.asyncio
    async def test_database_email_field_length_constraint(self, db_session: AsyncSession, user_model, user_data_fixture, boundary_string_data):
        """Test database-level email field length constraint."""
        # Test email at maximum length should work
        max_email = boundary_string_data["max_email"]
        data = {
            "email": max_email,
            "hashed_password": "valid_password"
        }

        user = user_model(**data)
        db_session.add(user)
        await db_session.commit()
        await db_session.refresh(user)
        
        assert user.email == max_email
        
        # Clean up
        await db_session.delete(user)
        await db_session.commit()

        # Test email over maximum length should raise error
        over_max_email = boundary_string_data["over_max_email"]
        data_over = {
            "email": over_max_email,
            "hashed_password": "valid_password"
        }
        
        with pytest.raises((IntegrityError, ValueError)):
            user_over = user_model(**data_over)
            db_session.add(user_over)
            await db_session.commit()

    @pytest.mark.asyncio
    async def test_database_password_field_length_constraint(self, db_session: AsyncSession, user_model, user_data_fixture, boundary_string_data):
        """Test database-level hashed_password field length constraint."""
        # Test password at maximum length (255 chars) should work
        max_password = "A" * 255
        data = {
            "email": "test_max_password@example.com",
            "hashed_password": max_password
        }
        
        user = user_model(**data)
        db_session.add(user)
        await db_session.commit()
        await db_session.refresh(user)
        
        assert user.hashed_password == max_password
        
        # Clean up
        await db_session.delete(user)
        await db_session.commit()

        # Test password over maximum length should raise error
        over_max_password = "A" * 256
        data_over = {
            "email": "test_over_password@example.com",
            "hashed_password": over_max_password
        }
        
        with pytest.raises((IntegrityError, ValueError)):
            user_over = user_model(**data_over)
            db_session.add(user_over)
            await db_session.commit()


@pytest.mark.parametrize("user_model,user_data_fixture", [
    (Tourist, "valid_tourist_db_data"),
    (Establishment, "valid_establishment_db_data"),
])
class TestBaseUserModelDatabaseOperations:
    """Test database operations for BaseUser-derived models."""

    @pytest.mark.asyncio
    async def test_query_user_by_email(self, db_session: AsyncSession, user_model, user_data_fixture, request):
        """Test querying user by email."""
        user_data = request.getfixturevalue(user_data_fixture)
        user = user_model(**user_data)
        db_session.add(user)
        await db_session.commit()

        # Query by email
        result = await db_session.execute(
            select(user_model).where(user_model.email == user_data["email"])
        )
        queried_user = result.scalar_one_or_none()

        assert queried_user is not None
        assert queried_user.email == user_data["email"]
        assert queried_user.hashed_password == user_data["hashed_password"]

    @pytest.mark.asyncio
    async def test_query_user_by_id(self, db_session: AsyncSession, user_model, user_data_fixture, request):
        """Test querying user by ID."""
        user_data = request.getfixturevalue(user_data_fixture)
        user = user_model(**user_data)
        db_session.add(user)
        await db_session.commit()
        await db_session.refresh(user)

        # Query by ID
        result = await db_session.execute(
            select(user_model).where(user_model.id == user.id)
        )
        queried_user = result.scalar_one_or_none()

        assert queried_user is not None
        assert queried_user.id == user.id
        assert queried_user.email == user_data["email"]

    @pytest.mark.asyncio
    async def test_update_user_email(self, db_session: AsyncSession, user_model, user_data_fixture, request):
        """Test updating user email."""
        user_data = request.getfixturevalue(user_data_fixture)
        user = user_model(**user_data)
        db_session.add(user)
        await db_session.commit()
        await db_session.refresh(user)

        # Update email
        new_email = f"updated_{user_data['email']}"
        user.email = new_email
        await db_session.commit()
        await db_session.refresh(user)

        assert user.email == new_email

    @pytest.mark.asyncio
    async def test_delete_user(self, db_session: AsyncSession, user_model, user_data_fixture, request):
        """Test deleting user."""
        user_data = request.getfixturevalue(user_data_fixture)
        user = user_model(**user_data)
        db_session.add(user)
        await db_session.commit()
        user_id = user.id

        # Delete user
        await db_session.delete(user)
        await db_session.commit()

        # Verify user is deleted
        result = await db_session.execute(
            select(user_model).where(user_model.id == user_id)
        )
        deleted_user = result.scalar_one_or_none()

        assert deleted_user is None


@pytest.mark.parametrize("user_model,user_data_fixture", [
    (Tourist, "valid_tourist_db_data"),
    (Establishment, "valid_establishment_db_data"),
])
class TestBaseUserModelStringRepresentation:
    """Test string representation methods of BaseUser-derived models."""

    def test_user_str_representation(self, user_model, user_data_fixture, request):
        """Test string representation of user model."""
        user_data = request.getfixturevalue(user_data_fixture)
        user = user_model(**user_data)
        
        # Since the model doesn't define __str__ or __repr__, test the default behavior
        str_repr = str(user)
        assert user_model.__name__ in str_repr
        
        # Test that the object can be represented as string without errors
        assert isinstance(str_repr, str)
        assert len(str_repr) > 0

    def test_user_repr_representation(self, user_model, user_data_fixture, request):
        """Test __repr__ representation of user model."""
        user_data = request.getfixturevalue(user_data_fixture)
        user = user_model(**user_data)
        
        repr_str = repr(user)
        assert isinstance(repr_str, str)
        assert len(repr_str) > 0
        # Default SQLAlchemy repr should contain class name
        assert user_model.__name__ in repr_str

    @pytest.mark.asyncio
    async def test_user_representation_after_db_save(self, db_session: AsyncSession, user_model, user_data_fixture, request):
        """Test string representation after saving to database."""
        user_data = request.getfixturevalue(user_data_fixture)
        user = user_model(**user_data)
        db_session.add(user)
        await db_session.commit()
        await db_session.refresh(user)
        
        # After saving, the representation should still work
        str_repr = str(user)
        repr_str = repr(user)
        
        assert isinstance(str_repr, str)
        assert isinstance(repr_str, str)
        assert len(str_repr) > 0
        assert len(repr_str) > 0