"""
Populate test data for reservation payment confirmation testing.

This script creates:
- 1 Tourist account
- 1 Owner account
- 1 Restaurant with availability configuration
"""

import asyncio
import httpx

# Configuration
BASE_URL = "http://localhost:8000/api/v1"

# Test accounts
TOURIST_EMAIL = "test.tourist@vibetrip.com"
TOURIST_PASSWORD = "Test123!@#"
TOURIST_FIRST_NAME = "Maria"
TOURIST_LAST_NAME = "Garcia"

OWNER_EMAIL = "test.owner@vibetrip.com"
OWNER_PASSWORD = "Test123!@#"
OWNER_NAME = "Carlos Rodriguez"

VERIFICATION_CODE = "123456"

# Restaurant data
RESTAURANT_DATA = {
    "title": "La Parrilla del Puerto",
    "description": "Auténtica parrilla argentina en el corazón de Puerto Madero. Especialidad en carnes premium y vinos de Mendoza.",
    "capacity": 80,
    "contact_email": "info@parrilladelpuerto.com",
    "contact_phone": "+54-11-4567-8900",
    "website": "https://www.parrilladelpuerto.com",
    "social_networks": [
        "https://instagram.com/parrilladelpuerto",
        "https://facebook.com/parrilladelpuerto"
    ],
    "country": "Argentina",
    "locality": "Puerto Madero",
    "place_id": "ChIJ_test_puerto_madero_AR",
    "postal_code": "C1107",
    "additional_info": "Piso 2, Local A - Vista al río",
    "formatted_address": "Av. Alicia Moreau de Justo 1234, Puerto Madero, Buenos Aires, Argentina",
    "latitude": -34.6118,
    "longitude": -58.3636
}

# Availability configuration
# Restaurant open Monday-Sunday
# Lunch: 12:00 - 16:00 (2-hour slots)
# Dinner: 19:00 - 23:00 (2-hour slots)
AVAILABILITY_DATA = {
    "capacity": 8,  # 8 people per time slot
    "duration": 2,  # 2-hour slots
    "monday": {"opening_hour": 12, "closing_hour": 23},
    "tuesday": {"opening_hour": 12, "closing_hour": 23},
    "wednesday": {"opening_hour": 12, "closing_hour": 23},
    "thursday": {"opening_hour": 12, "closing_hour": 23},
    "friday": {"opening_hour": 12, "closing_hour": 24},  # Open later on Friday
    "saturday": {"opening_hour": 12, "closing_hour": 24},  # Open later on Saturday
    "sunday": {"opening_hour": 12, "closing_hour": 22}  # Close earlier on Sunday
}


async def make_request(client, method, url, **kwargs):
    """Make HTTP request and handle errors."""
    try:
        response = await client.request(method, url, **kwargs)
        response.raise_for_status()
        return response.json()
    except httpx.HTTPStatusError as e:
        print(f"❌ Error: {e.request.method} {e.request.url} - {e.response.status_code}")
        print(f"   Response: {e.response.text}")
        return None
    except httpx.RequestError as e:
        print(f"❌ Network error: {e.request.url}")
        print("   Please ensure the backend server is running at http://localhost:8000")
        return None


async def create_tourist(client):
    """Create tourist account."""
    print(f"\n📝 Creating tourist: {TOURIST_EMAIL}")
    result = await make_request(
        client, "POST", f"{BASE_URL}/tourists",
        json={
            "email": TOURIST_EMAIL,
            "password": TOURIST_PASSWORD,
            "first_name": TOURIST_FIRST_NAME,
            "last_name": TOURIST_LAST_NAME
        }
    )
    if result:
        print(f"✅ Tourist created with ID: {result['id']}")
    return result


async def create_owner(client):
    """Create owner account."""
    print(f"\n📝 Creating owner: {OWNER_EMAIL}")
    result = await make_request(
        client, "POST", f"{BASE_URL}/owners",
        json={
            "email": OWNER_EMAIL,
            "password": OWNER_PASSWORD,
            "name": OWNER_NAME
        }
    )
    if result:
        print(f"✅ Owner created with ID: {result['id']}")
    return result


async def verify_email(client, email):
    """Verify email with code."""
    print(f"\n🔐 Verifying email: {email}")
    result = await make_request(
        client, "POST", f"{BASE_URL}/auth/verify/email",
        params={"email": email, "code": VERIFICATION_CODE}
    )
    if result:
        print(f"✅ Email verified successfully")
    return result


async def login(client, email, password):
    """Login and get access token."""
    print(f"\n🔑 Logging in as: {email}")
    result = await make_request(
        client, "POST", f"{BASE_URL}/auth/token",
        data={"username": email, "password": password}
    )
    if result:
        print(f"✅ Login successful")
        return result.get("access_token")
    return None


async def create_restaurant(client, token):
    """Create restaurant."""
    print(f"\n🏪 Creating restaurant: {RESTAURANT_DATA['title']}")
    headers = {"Authorization": f"Bearer {token}"}
    result = await make_request(
        client, "POST", f"{BASE_URL}/restaurants/",
        headers=headers, json=RESTAURANT_DATA
    )
    if result:
        print(f"✅ Restaurant created with ID: {result['id']}")
        print(f"   Location: {RESTAURANT_DATA['locality']}")
        print(f"   Capacity: {RESTAURANT_DATA['capacity']} people")
    return result


async def create_availability(client, token, restaurant_id):
    """Create availability configuration."""
    print(f"\n⏰ Configuring availability for restaurant ID: {restaurant_id}")
    headers = {"Authorization": f"Bearer {token}"}
    result = await make_request(
        client, "POST", f"{BASE_URL}/restaurants/{restaurant_id}/availability",
        headers=headers, json=AVAILABILITY_DATA
    )
    if result:
        print(f"✅ Availability configured")
        print(f"   Slot duration: {AVAILABILITY_DATA['duration']} hours")
        print(f"   Slot capacity: {AVAILABILITY_DATA['capacity']} people")
        print(f"   Monday-Thursday: 12:00 - 23:00")
        print(f"   Friday-Saturday: 12:00 - 24:00")
        print(f"   Sunday: 12:00 - 22:00")
    return result


async def main():
    """Main execution."""
    print("\n" + "="*70)
    print("🚀 VibeTrip Backend - Test Data Population")
    print("="*70)
    print("\nThis will create test data for reservation payment confirmation:")
    print("  ✓ Tourist account")
    print("  ✓ Owner account")
    print("  ✓ Restaurant with full details")
    print("  ✓ Availability configuration")
    print("\n" + "="*70)

    async with httpx.AsyncClient(timeout=30.0) as client:
        # Create tourist
        tourist = await create_tourist(client)
        if not tourist:
            print("\n❌ Failed to create tourist. Exiting.")
            return

        # Verify tourist email
        if not await verify_email(client, TOURIST_EMAIL):
            print("\n❌ Failed to verify tourist email. Exiting.")
            return

        # Create owner
        owner = await create_owner(client)
        if not owner:
            print("\n❌ Failed to create owner. Exiting.")
            return

        # Verify owner email
        if not await verify_email(client, OWNER_EMAIL):
            print("\n❌ Failed to verify owner email. Exiting.")
            return

        # Login as owner
        token = await login(client, OWNER_EMAIL, OWNER_PASSWORD)
        if not token:
            print("\n❌ Failed to login. Exiting.")
            return

        # Create restaurant
        restaurant = await create_restaurant(client, token)
        if not restaurant:
            print("\n❌ Failed to create restaurant. Exiting.")
            return

        # Create availability
        if not await create_availability(client, token, restaurant['id']):
            print("\n⚠️  Warning: Failed to configure availability")

        # Summary
        print("\n" + "="*70)
        print("✅ DATA POPULATION COMPLETE!")
        print("="*70)
        print(f"\n👤 Tourist Account:")
        print(f"   Email: {TOURIST_EMAIL}")
        print(f"   Password: {TOURIST_PASSWORD}")
        print(f"   Name: {TOURIST_FIRST_NAME} {TOURIST_LAST_NAME}")
        print(f"   ID: {tourist['id']}")

        print(f"\n👔 Owner Account:")
        print(f"   Email: {OWNER_EMAIL}")
        print(f"   Password: {OWNER_PASSWORD}")
        print(f"   Name: {OWNER_NAME}")
        print(f"   ID: {owner['id']}")

        print(f"\n🏪 Restaurant:")
        print(f"   Name: {RESTAURANT_DATA['title']}")
        print(f"   ID: {restaurant['id']}")
        print(f"   Location: {RESTAURANT_DATA['formatted_address']}")

        print(f"\n📋 Available Time Slots:")
        print(f"   12:00, 14:00, 16:00, 18:00, 20:00, 22:00")
        print(f"   (2-hour duration, 8 people per slot)")

        print(f"\n🧪 Test Reservation:")
        print(f"   POST {BASE_URL}/restaurants/reservations")
        print(f"   Headers: Authorization: Bearer <tourist_token>")
        print(f"   Body: {{")
        print(f"     \"restaurant_id\": {restaurant['id']},")
        print(f"     \"reservation_date\": \"2025-12-20\",")
        print(f"     \"reservation_time\": \"20:00:00\",")
        print(f"     \"attendees\": 4,")
        print(f"     \"first_name\": \"Maria\",")
        print(f"     \"last_name\": \"Garcia\",")
        print(f"     \"email\": \"maria@example.com\",")
        print(f"     \"phone\": \"+54-11-1234-5678\",")
        print(f"     \"special_requests\": \"Window seat please\",")
        print(f"     \"payment_method\": \"tarjeta\",")
        print(f"     \"card_number\": \"4111111111111111\",")
        print(f"     \"card_name\": \"MARIA GARCIA\",")
        print(f"     \"expiry_date\": \"12/25\",")
        print(f"     \"cvv\": \"123\"")
        print(f"   }}")

        print("\n" + "="*70)


if __name__ == "__main__":
    print("\nStarting in 2 seconds...")
    import time
    time.sleep(2)

    asyncio.run(main())
