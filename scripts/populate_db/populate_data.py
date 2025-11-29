import asyncio
import httpx
import random
from decimal import Decimal

# --- Configuration ---
BASE_URL = "http://localhost:8000/api/v1"

# Tourist credentials
TOURIST_EMAIL = "tourist@example.com"
TOURIST_PASSWORD = "string.123"
TOURIST_FIRST_NAME = "John"
TOURIST_LAST_NAME = "Doe"

# Owner credentials
OWNER_EMAIL = "restaurant_owner@example.com"
OWNER_PASSWORD = "string.123"
OWNER_NAME = "Restaurant Owner"

VERIFICATION_CODE = "123456"

# --- Sample Data ---
RESTAURANT_NAMES = [
    "La Parrilla Argentina", "Sushi Zen", "Trattoria Bella Italia",
    "Le Petit Bistro", "Thai Orchid", "El Asador Criollo",
    "Sakura Japanese", "Mediterranean Breeze", "The Steakhouse",
    "Vegan Garden", "Seafood Paradise", "Pizza Napolitana",
    "Burger & Grill", "Indian Spice", "Mexican Cantina",
    "Farm to Table", "The Wine Cellar", "Urban Kitchen",
    "Coastal Catch", "Mountain View Restaurant"
]

DESCRIPTIONS = [
    "Experience authentic flavors in a cozy atmosphere with the finest ingredients.",
    "A culinary journey featuring traditional recipes passed down through generations.",
    "Modern cuisine meets classic techniques in our award-winning restaurant.",
    "Fresh, locally-sourced ingredients prepared with passion and expertise.",
    "An intimate dining experience showcasing seasonal specialties.",
    "Where food lovers gather to enjoy exceptional dishes and warm hospitality.",
    "Innovative menu crafted by our expert chefs using premium ingredients.",
    "A hidden gem offering unforgettable flavors and impeccable service.",
    "Casual elegance paired with bold, creative flavors.",
    "From our kitchen to your table, taste the difference quality makes."
]

# Real Buenos Aires neighborhoods with actual coordinates
NEIGHBORHOODS = [
    {"name": "Palermo", "lat": -34.5875, "lng": -58.4225, "streets": ["Av. Santa Fe", "Av. Las Heras", "Av. Córdoba"]},
    {"name": "Recoleta", "lat": -34.5889, "lng": -58.3933, "streets": ["Av. Callao", "Av. Pueyrredón", "Av. Quintana"]},
    {"name": "San Telmo", "lat": -34.6211, "lng": -58.3724, "streets": ["Av. Defensa", "Av. Brasil", "Av. San Juan"]},
    {"name": "Belgrano", "lat": -34.5627, "lng": -58.4576, "streets": ["Av. Cabildo", "Av. Monroe", "Av. Libertador"]},
    {"name": "Caballito", "lat": -34.6186, "lng": -58.4397, "streets": ["Av. Rivadavia", "Av. Acoyte", "Av. Pedro Goyena"]},
    {"name": "Villa Crespo", "lat": -34.5987, "lng": -58.4377, "streets": ["Av. Corrientes", "Av. Scalabrini Ortiz", "Av. Warnes"]},
    {"name": "Colegiales", "lat": -34.5742, "lng": -58.4484, "streets": ["Av. Cabildo", "Av. Forest", "Av. Dorrego"]},
    {"name": "Núñez", "lat": -34.5437, "lng": -58.4610, "streets": ["Av. del Libertador", "Av. Cabildo", "Av. Congreso"]},
    {"name": "Puerto Madero", "lat": -34.6118, "lng": -58.3636, "streets": ["Av. Alicia Moreau de Justo", "Av. Huergo", "Av. Madero"]},
    {"name": "Monserrat", "lat": -34.6116, "lng": -58.3844, "streets": ["Av. de Mayo", "Av. Belgrano", "Av. Rivadavia"]},
    {"name": "Retiro", "lat": -34.5925, "lng": -58.3772, "streets": ["Av. del Libertador", "Av. Santa Fe", "Av. Córdoba"]},
    {"name": "Barrio Norte", "lat": -34.5964, "lng": -58.3964, "streets": ["Av. Callao", "Av. Córdoba", "Av. Santa Fe"]},
    {"name": "Almagro", "lat": -34.6086, "lng": -58.4189, "streets": ["Av. Corrientes", "Av. Rivadavia", "Av. Medrano"]},
    {"name": "Balvanera", "lat": -34.6096, "lng": -58.4011, "streets": ["Av. Corrientes", "Av. Pueyrredón", "Av. Entre Ríos"]},
    {"name": "La Boca", "lat": -34.6345, "lng": -58.3636, "streets": ["Av. Almirante Brown", "Av. Pedro de Mendoza", "Caminito"]},
    {"name": "Constitución", "lat": -34.6277, "lng": -58.3816, "streets": ["Av. San Juan", "Av. Brasil", "Av. Entre Ríos"]},
    {"name": "Flores", "lat": -34.6333, "lng": -58.4667, "streets": ["Av. Rivadavia", "Av. Avellaneda", "Av. Directorio"]},
    {"name": "Chacarita", "lat": -34.5886, "lng": -58.4511, "streets": ["Av. Corrientes", "Av. Warnes", "Av. Forest"]},
    {"name": "Villa Urquiza", "lat": -34.5725, "lng": -58.4819, "streets": ["Av. Triunvirato", "Av. Monroe", "Av. Olazábal"]},
    {"name": "Boedo", "lat": -34.6333, "lng": -58.4167, "streets": ["Av. Boedo", "Av. San Juan", "Av. La Plata"]},
]

# --- Helper Functions ---

async def make_request(client, method, url, **kwargs):
    """A wrapper to handle HTTP requests and errors."""
    try:
        response = await client.request(method, url, **kwargs)
        response.raise_for_status()
        return response.json()
    except httpx.HTTPStatusError as e:
        print(f"Error: {e.request.method} {e.request.url} - {e.response.status_code}")
        print(f"Response: {e.response.text}")
        return None
    except httpx.RequestError as e:
        print(f"An error occurred while requesting {e.request.url!r}.")
        print("Please ensure the backend server is running at http://localhost:8000.")
        return None

# --- API Interaction Functions ---

async def create_tourist(client, email, password, first_name, last_name):
    """Create a new tourist account."""
    print(f"--- Creating tourist: {email} ---")
    return await make_request(
        client, "POST", f"{BASE_URL}/tourists",
        json={
            "email": email,
            "password": password,
            "first_name": first_name,
            "last_name": last_name
        }
    )

async def create_owner(client, email, password, name):
    """Create a new owner account."""
    print(f"--- Creating owner: {email} ---")
    return await make_request(
        client, "POST", f"{BASE_URL}/owners",
        json={"email": email, "password": password, "name": name}
    )

async def verify_email(client, email, code):
    """Verify owner email with verification code."""
    print(f"--- Verifying email: {email} with code: {code} ---")
    return await make_request(
        client, "POST", f"{BASE_URL}/auth/verify/email",
        params={"email": email, "code": code}
    )

async def login(client, email, password):
    """Login and get access token."""
    print(f"--- Logging in as: {email} ---")
    data = {"username": email, "password": password}
    response_data = await make_request(client, "POST", f"{BASE_URL}/auth/token", data=data)
    if response_data:
        print("Login successful.")
        return response_data.get("access_token")
    return None

async def create_restaurant(client, token, restaurant_data):
    """Create a new restaurant."""
    print(f"--- Creating restaurant: {restaurant_data['title']} ---")
    headers = {"Authorization": f"Bearer {token}"}
    return await make_request(
        client, "POST", f"{BASE_URL}/restaurants/",
        headers=headers, json=restaurant_data
    )

async def create_restaurant_availability(client, token, restaurant_id, availability_data):
    """Create availability configuration for a restaurant."""
    print(f"--- Creating availability for restaurant ID: {restaurant_id} ---")
    headers = {"Authorization": f"Bearer {token}"}
    return await make_request(
        client, "POST", f"{BASE_URL}/restaurants/{restaurant_id}/availability",
        headers=headers, json=availability_data
    )

# --- Data Generation Functions ---

def generate_restaurant_data(index):
    """Generate restaurant data for creation."""
    # Use modulo to cycle through neighborhoods if we have more restaurants than neighborhoods
    neighborhood = NEIGHBORHOODS[index % len(NEIGHBORHOODS)]

    # Add slight random variation to coordinates (within ~500m of center)
    lat_variation = (random.random() - 0.5) * 0.005
    lng_variation = (random.random() - 0.5) * 0.005

    street = random.choice(neighborhood["streets"])
    street_number = random.randint(100, 9999)

    return {
        "title": RESTAURANT_NAMES[index],
        "description": random.choice(DESCRIPTIONS),
        "capacity": random.choice([30, 40, 50, 60, 80, 100, 120]),
        "contact_email": f"contact.{RESTAURANT_NAMES[index].lower().replace(' ', '')}@example.com",
        "contact_phone": f"+54-11-{random.randint(4000, 4999)}-{random.randint(1000, 9999)}",
        "website": f"https://www.{RESTAURANT_NAMES[index].lower().replace(' ', '')}.com",
        "social_networks": [
            f"https://instagram.com/{RESTAURANT_NAMES[index].lower().replace(' ', '')}",
            f"https://facebook.com/{RESTAURANT_NAMES[index].lower().replace(' ', '')}"
        ],
        "country": "Argentina",
        "locality": neighborhood["name"],
        "place_id": f"ChIJ{random.randint(100000000000, 999999999999)}_AR",
        "postal_code": f"C{random.randint(1000, 1450)}{'ABCD'[random.randint(0, 3)]}",
        "additional_info": f"Floor {random.randint(1, 5)}, Local {random.choice(['A', 'B', 'C'])}",
        "formatted_address": f"{street} {street_number}, {neighborhood['name']}, Buenos Aires, Argentina",
        "latitude": neighborhood["lat"] + lat_variation,
        "longitude": neighborhood["lng"] + lng_variation
    }

def generate_availability_data():
    """Generate random availability configuration."""
    # Random opening/closing hours
    opening_hour = random.choice([9, 10, 11, 12])
    closing_hour = random.choice([21, 22, 23])

    return {
        "capacity": random.choice([4, 6, 8, 10]),  # People per slot
        "duration": random.choice([1, 2]),  # Hours per slot
        "monday": {"opening_hour": opening_hour, "closing_hour": closing_hour},
        "tuesday": {"opening_hour": opening_hour, "closing_hour": closing_hour},
        "wednesday": {"opening_hour": opening_hour, "closing_hour": closing_hour},
        "thursday": {"opening_hour": opening_hour, "closing_hour": closing_hour},
        "friday": {"opening_hour": opening_hour, "closing_hour": closing_hour + 1},
        "saturday": {"opening_hour": opening_hour + 1, "closing_hour": closing_hour + 1},
        "sunday": {"opening_hour": opening_hour + 2, "closing_hour": closing_hour - 1}
    }

# --- Main Execution ---

async def main():
    """Main function to run the population script."""
    async with httpx.AsyncClient(timeout=30.0) as client:

        # 1. Create Tourist Account
        print("\n" + "="*60)
        print("STEP 1: Creating Tourist Account")
        print("="*60)
        tourist = await create_tourist(
            client, TOURIST_EMAIL, TOURIST_PASSWORD,
            TOURIST_FIRST_NAME, TOURIST_LAST_NAME
        )
        if not tourist:
            print("Failed to create tourist. Exiting.")
            return

        tourist_id = tourist['id']
        print(f"✓ Tourist created successfully with ID: {tourist_id}")

        # 2. Verify Tourist Email
        print("\n" + "="*60)
        print("STEP 2: Verifying Tourist Email")
        print("="*60)
        verification_result = await verify_email(client, TOURIST_EMAIL, VERIFICATION_CODE)
        if verification_result is None:
            print("Failed to verify tourist email. Exiting.")
            return
        print("✓ Tourist email verified successfully")

        # 3. Create Owner Account
        print("\n" + "="*60)
        print("STEP 3: Creating Owner Account")
        print("="*60)
        owner = await create_owner(client, OWNER_EMAIL, OWNER_PASSWORD, OWNER_NAME)
        if not owner:
            print("Failed to create owner. Exiting.")
            return

        owner_id = owner['id']
        print(f"✓ Owner created successfully with ID: {owner_id}")

        # 4. Verify Owner Email
        print("\n" + "="*60)
        print("STEP 4: Verifying Owner Email")
        print("="*60)
        verification_result = await verify_email(client, OWNER_EMAIL, VERIFICATION_CODE)
        if verification_result is None:
            print("Failed to verify owner email. Exiting.")
            return
        print("✓ Owner email verified successfully")

        # 5. Login to Get Token
        print("\n" + "="*60)
        print("STEP 5: Logging In as Owner")
        print("="*60)
        token = await login(client, OWNER_EMAIL, OWNER_PASSWORD)
        if not token:
            print("Failed to log in. Exiting.")
            return
        print("✓ Login successful, token obtained")

        # 6. Create 1 Restaurant
        print("\n" + "="*60)
        print("STEP 6: Creating Restaurant")
        print("="*60)

        restaurant_data = generate_restaurant_data(0)
        restaurant = await create_restaurant(client, token, restaurant_data)

        if not restaurant:
            print("Failed to create restaurant. Exiting.")
            return

        restaurant_id = restaurant['id']
        print(f"✓ Restaurant created with ID: {restaurant_id}")
        print(f"  - Title: {restaurant_data['title']}")
        print(f"  - Description: {restaurant_data['description']}")
        print(f"  - Capacity: {restaurant_data['capacity']}")
        print(f"  - Location: {restaurant_data['formatted_address']}")

        # 7. Create Availability for Restaurant
        print("\n" + "="*60)
        print("STEP 7: Configuring Restaurant Availability")
        print("="*60)
        availability_data = generate_availability_data()
        availability = await create_restaurant_availability(
            client, token, restaurant_id, availability_data
        )
        if availability:
            print(f"✓ Availability configured for restaurant {restaurant_id}")
        else:
            print(f"⚠ Failed to configure availability for restaurant {restaurant_id}")

        # Summary
        print("\n" + "="*60)
        print("SUMMARY")
        print("="*60)
        print(f"✓ Tourist created: {TOURIST_EMAIL}")
        print(f"  - Name: {TOURIST_FIRST_NAME} {TOURIST_LAST_NAME}")
        print(f"  - Password: {TOURIST_PASSWORD}")
        print(f"  - Tourist ID: {tourist_id}")
        print()
        print(f"✓ Owner created: {OWNER_EMAIL}")
        print(f"  - Name: {OWNER_NAME}")
        print(f"  - Password: {OWNER_PASSWORD}")
        print(f"  - Owner ID: {owner_id}")
        print()
        print(f"✓ Restaurant created: {restaurant_data['title']}")
        print(f"  - Restaurant ID: {restaurant_id}")
        print(f"  - Location: {restaurant_data['locality']}")
        print()
        print("\n--- Data population script finished! ---")
        print("\nYou can now:")
        print(f"  - Login as tourist: {TOURIST_EMAIL}")
        print(f"  - Login as owner: {OWNER_EMAIL}")
        print(f"  - Password for both: string.123")
        print(f"  - View restaurants at: GET {BASE_URL}/restaurants/")
        print(f"  - View owner's restaurants at: GET {BASE_URL}/restaurants/owner/{owner_id}")

if __name__ == "__main__":
    # NOTE: Ensure the VibeTrip backend server is running before executing this script.
    # It's recommended to start with a fresh, empty database.
    # Run with: python populate_data.py
    print("\n" + "="*60)
    print("VibeTrip Backend - Test Data Population Script")
    print("="*60)
    print("\nThis script will:")
    print("  1. Create a tourist account (tourist@example.com)")
    print("  2. Verify the tourist's email")
    print("  3. Create a restaurant owner account (restaurant_owner@example.com)")
    print("  4. Verify the owner's email")
    print("  5. Login to obtain an access token")
    print("  6. Create 1 restaurant with full details")
    print("  7. Configure availability for the restaurant")
    print("\nBoth accounts use password: string.123")
    print("\nStarting in 2 seconds...")
    print("="*60 + "\n")

    import time
    time.sleep(2)

    asyncio.run(main())
