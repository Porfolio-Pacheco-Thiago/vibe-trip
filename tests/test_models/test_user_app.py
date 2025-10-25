"""Comprehensive HTTP tests for BaseUser-derived models (Tourist and Establishment)."""

import pytest
from httpx import AsyncClient


# Parametrize tests to run for both Tourist and Establishment
@pytest.mark.parametrize("endpoint,creation_data_fixture,model_name", [
    ("/api/v1/tourists", "valid_tourist_creation_data", "tourist"),
    ("/api/v1/establishments", "valid_establishment_creation_data", "establishment"),
])
class TestBaseUserModelCreation:
    """Test BaseUser-derived model creation with various data scenarios."""

    @pytest.mark.asyncio
    async def test_create_user_with_valid_data(self, client: AsyncClient, endpoint, creation_data_fixture, model_name, request):
        """Test creating a user with valid data."""
        creation_data = request.getfixturevalue(creation_data_fixture)
        response = await client.post(endpoint, json=creation_data)
        assert response.status_code == 201

    @pytest.mark.asyncio
    async def test_create_multiple_users(self, client: AsyncClient, endpoint, creation_data_fixture, model_name, request):
        """Test creating multiple users with different emails."""
        users_data = [
            {"email": f"{model_name}1@example.com", "password": "password_123"},
            {"email": f"{model_name}2@example.com", "password": "password_456"},
            {"email": f"{model_name}3@example.com", "password": "password_789"}
        ]

        created_users = []
        for data in users_data:
            response = await client.post(endpoint, json=data)
            assert response.status_code == 201
            created_users.append(response.json())

        assert len(created_users) == len(users_data)


@pytest.mark.parametrize("endpoint,creation_data_fixture,model_name", [
    ("/api/v1/tourists", "valid_tourist_creation_data", "tourist"),
    ("/api/v1/establishments", "valid_establishment_creation_data", "establishment"),
])
class TestBaseUserModelValidation:
    """Test BaseUser-derived model field validation and constraints."""

    @pytest.mark.asyncio
    async def test_email_uniqueness_constraint(self, client: AsyncClient, endpoint, creation_data_fixture, model_name, request):
        """Test that email field has uniqueness constraint."""
        creation_data = request.getfixturevalue(creation_data_fixture)
        
        # First creation should succeed
        response1 = await client.post(endpoint, json=creation_data)
        assert response1.status_code == 201

        # Second creation with the same email should fail with 409
        response2 = await client.post(endpoint, json=creation_data)
        assert response2.status_code == 409
        assert "detail" in response2.json()

    @pytest.mark.asyncio
    async def test_required_email_field_validation(self, client: AsyncClient, endpoint, creation_data_fixture, model_name, request):
        """Test that email field is required."""
        user_data_missing_email = {
            "password": "password_123"
        }

        response = await client.post(endpoint, json=user_data_missing_email)
        assert response.status_code == 422
        assert "detail" in response.json()

    @pytest.mark.asyncio
    async def test_required_password_field_validation(self, client: AsyncClient, endpoint, creation_data_fixture, model_name, request):
        """Test that password field is required."""
        user_data_missing_password = {
            "email": "user@example.com"
        }

        response = await client.post(endpoint, json=user_data_missing_password)
        assert response.status_code == 422
        assert "detail" in response.json()

    @pytest.mark.asyncio
    async def test_invalid_email_format_validation(self, client: AsyncClient, endpoint, creation_data_fixture, model_name, request):
        """Test validation of email format."""
        creation_data = request.getfixturevalue(creation_data_fixture)
        
        invalid_emails = [
            "invalid_email",
            "invalid@",
            "@invalid.com",
            "invalid.email",
            "invalid@.com",
            "invalid@com",
            "",
            "   ",
        ]

        for invalid_email in invalid_emails:
            invalid_data = creation_data.copy()
            invalid_data["email"] = invalid_email

            response = await client.post(endpoint, json=invalid_data)
            assert response.status_code == 422
            assert "detail" in response.json()

    @pytest.mark.asyncio
    async def test_email_length_validation(self, client: AsyncClient, endpoint, creation_data_fixture, model_name, boundary_string_data, request):
        """Test email field length validation."""
        creation_data = request.getfixturevalue(creation_data_fixture)
        
        # Test with overly long email
        valid_data = creation_data.copy()
        valid_data["email"] = boundary_string_data["max_email"]
        response = await client.post(endpoint, json=valid_data)
        assert response.status_code == 201

        invalid_data = creation_data.copy()
        invalid_data["email"] = boundary_string_data["over_max_email"]
        response = await client.post(endpoint, json=invalid_data)
        assert response.status_code == 422
        assert "detail" in response.json()

    @pytest.mark.asyncio
    async def test_password_length_validation(self, client: AsyncClient, endpoint, creation_data_fixture, model_name, boundary_string_data, request):
        """Test password field length validation."""
        data = {
            "email": "test@example1.com",
            "password": "password_123"
        }

        max_password = "1!" + "a" * (boundary_string_data["max_password_length"] - 2)
        data["password"] = max_password
        response = await client.post(endpoint, json=data)
        assert response.status_code == 201

        data_over = {
            "email": "test@example2.com",
            "password": "password_123"
        }

        over_max_password = "1!" + "a" * (boundary_string_data["max_password_length"] - 1)
        data_over["password"] = over_max_password
        response = await client.post(endpoint, json=data_over)
        assert response.status_code == 422
        assert "detail" in response.json()

    @pytest.mark.asyncio
    async def test_password_minimum_length_constraint(self, client: AsyncClient, endpoint, creation_data_fixture, model_name, request):
        """Test that password must be at least 8 characters long."""
        short_passwords = [
            "",         # Empty password
            "a",        # 1 character
            "ab",       # 2 characters
            "abc",      # 3 characters
            "abcd",     # 4 characters
            "abcde",    # 5 characters
            "abcdef",   # 6 characters
            "abcdefg"   # 7 characters
        ]

        for i, password in enumerate(short_passwords):
            establishment_data = {
                "email": f"test{i}@example.com",
                "password": password
            }
            response = await client.post(endpoint, json=establishment_data)
            assert response.status_code == 422

    @pytest.mark.asyncio
    async def test_password_special_character_requirement(self, client: AsyncClient, endpoint, creation_data_fixture, model_name, request):
        """Test that password must contain at least one special character."""
        passwords_without_special_chars = [
            "abcdefgh",         # Only letters
            "12345678",         # Only numbers
            "abcd1234",         # Letters and numbers only
            "ABCDEFGH",         # Only uppercase letters
            "AbCdEfGh",         # Mixed case letters
            "Password123",      # Letters and numbers, no special chars
        ]

        for i, password in enumerate(passwords_without_special_chars):
            establishment_data = {
                "email": f"test{i}@example.com",
                "password": password
            }
            response = await client.post(endpoint, json=establishment_data)
            assert response.status_code == 422

    @pytest.mark.asyncio
    async def test_password_number_requirement(self, client: AsyncClient, endpoint, creation_data_fixture, model_name, request):
        """Test that password must contain at least one number."""
        passwords_without_numbers = [
            "abcdefgh",         # Only letters
            "password!",        # Letters and special char, no number
            "PASSWORD!",        # Uppercase letters and special char, no number
            "Password!",        # Mixed case letters and special char, no number
            "!@#$%^&*",         # Only special characters
            "abcdefg!",         # Letters and special char, no number
        ]

        for i, password in enumerate(passwords_without_numbers):
            establishment_data = {
                "email": f"test{i}@example.com",
                "password": password
            }
            response = await client.post(endpoint, json=establishment_data)
            assert response.status_code == 422

    @pytest.mark.asyncio
    async def test_valid_passwords_with_security_constraints(self, client: AsyncClient, endpoint, creation_data_fixture, model_name, request):
        """Test that passwords meeting all security requirements are accepted."""
        valid_passwords = [
            "Password1!",       # 10 chars, has letter, number, special char
            "abcdefg1!",        # 10 chars, has letter, number, special char
            "12345678!a",       # 11 chars, has letter, number, special char
            "Test123!",         # 9 chars, has letter, number, special char
            "MyPass1@",         # 9 chars, has letter, number, special char
            "Secure2#",         # 9 chars, has letter, number, special char
            "Valid3$Pass",      # 12 chars, has letter, number, special char
            "Complex4%Word",    # 14 chars, has letter, number, special char
        ]

        for i, password in enumerate(valid_passwords):
            establishment_data = {
                "email": f"valid{i}@example.com",
                "password": password
            }
            response = await client.post(endpoint, json=establishment_data)
            assert response.status_code == 201
            body = response.json()
            assert body.get("email") == f"valid{i}@example.com"


@pytest.mark.parametrize("endpoint,creation_data_fixture,model_name", [
    ("/api/v1/tourists", "valid_tourist_creation_data", "tourist"),
    ("/api/v1/establishments", "valid_establishment_creation_data", "establishment"),
])
class TestBaseUserModelEdgeCases:
    """Test edge cases and boundary conditions for BaseUser-derived models."""

    @pytest.mark.asyncio
    async def test_user_with_special_characters_in_email(self, client: AsyncClient, endpoint, creation_data_fixture, model_name, request):
        """Test user creation with special characters in email."""
        special_emails = [
            "test+tag@example.com",
            "test.with.dots@example.com",
            "test_with_underscores@example.com",
            "test-with-hyphens@example.com",
            "123numbers@example.com",
            "test@sub.domain.example.com"
        ]

        for i, email in enumerate(special_emails):
            user_data = {
                "email": email,
                "password": f"password_{i}"
            }
            response = await client.post(endpoint, json=user_data)
            assert response.status_code == 201
            assert response.json().get("email") == email

    @pytest.mark.asyncio
    async def test_user_with_special_characters_in_password(self, client: AsyncClient, endpoint, creation_data_fixture, model_name, request):
        """Test user creation with special characters in password."""
        special_passwords = [
            "password1!@#$%^&*()",
            "password1_with_underscores",
            "password1-with-hyphens",
            "password1_123456789",
            "пароль1_кириллица",
            "contraseña1_español",
            "пароль1!@#$%^&*()"
        ]

        for i, password in enumerate(special_passwords):
            user_data = {
                "email": f"test{i}_{model_name}@example.com",
                "password": password
            }
            response = await client.post(endpoint, json=user_data)
            assert response.status_code == 201
            body = response.json()
            assert body.get("email") == user_data["email"]
            assert "id" in body

    @pytest.mark.asyncio
    async def test_user_with_minimum_length_fields(self, client: AsyncClient, endpoint, creation_data_fixture, model_name, request):
        """Test user creation with minimum length fields."""
        user_data = {
            "email": "a@b.c",  # Minimum valid email
            "password": "pw_12345"  # Minimum valid password
        }

        response = await client.post(endpoint, json=user_data)
        assert response.status_code == 201
        body = response.json()
        assert body.get("email") == "a@b.c"
        assert "id" in body

    @pytest.mark.asyncio
    async def test_case_insensitive_email_uniqueness(self, client: AsyncClient, endpoint, creation_data_fixture, model_name, request):
        """Test that email uniqueness behavior."""
        creation_data = request.getfixturevalue(creation_data_fixture)
        base_email = f"test_case_{model_name}@example.com"
        
        # Create user with lowercase email
        lowercase_data = creation_data.copy()
        lowercase_data["email"] = base_email.lower()
        response1 = await client.post(endpoint, json=lowercase_data)
        assert response1.status_code == 201

        # Try to create user with uppercase email
        uppercase_data = creation_data.copy()
        uppercase_data["email"] = base_email.upper()
        response2 = await client.post(endpoint, json=uppercase_data)
        assert response2.status_code == 409
        assert "detail" in response2.json()

    @pytest.mark.asyncio
    async def test_null_fields_validation(self, client: AsyncClient, endpoint, creation_data_fixture, model_name, request):
        """Test validation with null fields."""
        creation_data = request.getfixturevalue(creation_data_fixture)
        
        # Test null email
        null_email_data = creation_data.copy()
        null_email_data["email"] = None
        response = await client.post(endpoint, json=null_email_data)
        assert response.status_code == 422

        # Test null password
        null_password_data = creation_data.copy()
        null_password_data["password"] = None
        response = await client.post(endpoint, json=null_password_data)
        assert response.status_code == 422