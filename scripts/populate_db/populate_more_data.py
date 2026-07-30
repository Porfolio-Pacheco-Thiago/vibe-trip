
import asyncio
import httpx
import random
from decimal import Decimal

# --- Configuration ---
BASE_URL = "http://vibetrip-backend:8000/api/v1"

# New User credentials
OWNER_EMAIL = "new_owner3@example.com"
OWNER_PASSWORD = "string.123"
OWNER_NAME = "New Test Owner 3"

TOURIST_EMAIL = "new_tourist3@example.com"
TOURIST_PASSWORD = "string.123"
TOURIST_FIRST_NAME = "Alice"
TOURIST_LAST_NAME = "Wonderland"

VERIFICATION_CODE = "123456" # Default verification code

# --- Sample Data ---
RESTAURANTS_DATA = [
    {
        "title": "The Golden Spoon 3",
        "description": "A fine dining experience with a touch of magic. Our chefs craft exquisite dishes from locally sourced ingredients.",
        "capacity": 50,
        "contact_email": "contact@goldenspoon.com",
        "contact_phone": "+54-11-5555-1234",
        "website": "https://www.thegoldenspoon.com",
        "social_networks": ["https://instagram.com/goldenspoon", "https://facebook.com/goldenspoon"],
        "country": "Argentina", "locality": "Palermo", "place_id": "ChIJtest1", "postal_code": "C1425",
        "additional_info": "Rooftop dining available.",
        "formatted_address": "Av. del Libertador 3883, C1425 CABA, Argentina",
        "latitude": -34.570, "longitude": -58.423
    },
    {
        "title": "The Azure Bite 3",
        "description": "Seafood restaurant with the freshest catches from the Atlantic. Enjoy the ocean breeze in our open-air seating.",
        "capacity": 70,
        "contact_email": "contact@azurebite.com",
        "contact_phone": "+54-11-5555-5678",
        "website": "https://www.theazurebite.com",
        "social_networks": ["https://instagram.com/azurebite"],
        "country": "Argentina", "locality": "Puerto Madero", "place_id": "ChIJtest2", "postal_code": "C1107",
        "additional_info": "Reservations recommended for waterfront tables.",
        "formatted_address": "Juana Manso 1169, C1107 CABA, Argentina",
        "latitude": -34.617, "longitude": -58.363
    }
]

TOUR_AGENCY_DATA = {
    "title": "BA Historic Tours 3",
    "description": "Your experts in discovering the rich history of Buenos Aires.",
    "contact_email": "contact@bahistorictours.com",
    "country": "Argentina", "locality": "San Telmo", "place_id": "ChIJtestagency", "postal_code": "C1063",
    "additional_info": "Office on the 2nd floor.",
    "formatted_address": "Defensa 123, C1063 CABA, Argentina",
    "latitude": -34.617, "longitude": -58.372
}


TOUR_DATA = {
    "title": "Historic Buenos Aires Walking Tour 3",
    "description": "Explore the historic neighborhoods of San Telmo and Monserrat. Discover the stories behind the city's most iconic landmarks.",
    "capacity": 15,
    "price": 50.00,
    "duration_hours": 3,
    "country": "Argentina", "locality": "San Telmo", "place_id": "ChIJtest3", "postal_code": "C1063",
    "additional_info": "Comfortable walking shoes are recommended.",
    "formatted_address": "Plaza de Mayo, C1063 CABA, Argentina",
    "latitude": -34.608, "longitude": -58.372,
}

# --- Helper Functions ---
async def make_request(client, method, url, **kwargs):
    """A wrapper to handle HTTP requests and errors."""
    try:
        response = await client.request(method, url, timeout=30.0, **kwargs)
        if 300 <= response.status_code < 400:
            print(f"Redirect received: {response.status_code} for {response.url}")
            return None
        response.raise_for_status()
        return response.json()
    except httpx.HTTPStatusError as e:
        print(f"Error: {e.request.method} {e.request.url} - {e.response.status_code}")
        print(f"Response: {e.response.text}")
        return None
    except httpx.RequestError as e:
        print(f"An error occurred while requesting {e.request.url!r}.")
        print(f"Is the server running and accessible at {BASE_URL}?")
        return None

# --- API Interaction Functions ---
async def create_user(client, endpoint, data, user_type):
    """Create a new user (tourist or owner)."""
    print(f"--- Creating {user_type}: {data['email']} ---")
    return await make_request(client, "POST", f"{BASE_URL}/{endpoint}", json=data)

async def verify_email(client, email, code):
    """Verify email with verification code."""
    print(f"--- Verifying email: {email} with code: {code} ---")
    return await make_request(client, "POST", f"{BASE_URL}/auth/verify/email", params={"email": email, "code": code})

async def login(client, email, password):
    """Login and get access token."""
    print(f"--- Logging in as: {email} ---")
    data = {"username": email, "password": password}
    response_data = await make_request(client, "POST", f"{BASE_URL}/auth/token", data=data)
    if response_data:
        print("Login successful.")
        return response_data.get("access_token")
    return None

async def create_entity(client, token, endpoint, data, params=None):
    """Create a new entity (restaurant, tour, etc.)."""
    print(f"--- Creating {endpoint}: {data['title']} ---")
    headers = {"Authorization": f"Bearer {token}"}
    return await make_request(client, "POST", f"{BASE_URL}/{endpoint}/", headers=headers, json=data, params=params)

async def create_availability(client, token, entity_type, entity_id, availability_data):
    """Create availability for an entity."""
    print(f"--- Creating availability for {entity_type} ID: {entity_id} ---")
    headers = {"Authorization": f"Bearer {token}"}
    url = f"{BASE_URL}/{entity_type}s/{entity_id}/availability"
    return await make_request(client, "POST", url, headers=headers, json=availability_data)

# --- Main Execution ---
async def main():
    async with httpx.AsyncClient(follow_redirects=True) as client:
        # Create and verify owner
        owner_data = {"email": OWNER_EMAIL, "password": OWNER_PASSWORD, "name": OWNER_NAME}
        owner = await create_user(client, "owners", owner_data, "owner")
        if not owner: return
        await verify_email(client, OWNER_EMAIL, VERIFICATION_CODE)

        # Create and verify tourist
        tourist_data = {"email": TOURIST_EMAIL, "password": TOURIST_PASSWORD, "first_name": TOURIST_FIRST_NAME, "last_name": TOURIST_LAST_NAME}
        await create_user(client, "tourists", tourist_data, "tourist")
        await verify_email(client, TOURIST_EMAIL, VERIFICATION_CODE)

        # Login as owner
        token = await login(client, OWNER_EMAIL, OWNER_PASSWORD)
        if not token: return

        # Create restaurants
        for restaurant_data in RESTAURANTS_DATA:
            restaurant = await create_entity(client, token, "restaurants", restaurant_data)
            if restaurant:
                availability = {
                    "capacity": 10, "duration": 2,
                    "monday": {"opening_hour": 12, "closing_hour": 22},
                    "tuesday": {"opening_hour": 12, "closing_hour": 22},
                    "wednesday": {"opening_hour": 12, "closing_hour": 22},
                    "thursday": {"opening_hour": 12, "closing_hour": 23},
                    "friday": {"opening_hour": 12, "closing_hour": 23},
                    "saturday": {"opening_hour": 12, "closing_hour": 23},
                    "sunday": {"opening_hour": 12, "closing_hour": 21},
                }
                await create_availability(client, token, "restaurant", restaurant['id'], availability)

        # Create Tour Agency
        agency = await create_entity(client, token, "tours-agencies", TOUR_AGENCY_DATA)
        if not agency: return

        # Create tour
        if agency:
            tour = await create_entity(client, token, "tours", TOUR_DATA, params={"agency_id": agency['id']})
            if tour:
                tour_availability = {
                    "capacity": 10, "duration": 3,
                    "monday": {"opening_hour": 10, "closing_hour": 13},
                    "wednesday": {"opening_hour": 10, "closing_hour": 13},
                    "friday": {"opening_hour": 14, "closing_hour": 17},
                }
                await create_availability(client, token, "tour", tour['id'], tour_availability)

    print("\n--- Data population script finished! ---")

if __name__ == "__main__":
    print("--- Starting data population script ---")
    asyncio.run(main())
