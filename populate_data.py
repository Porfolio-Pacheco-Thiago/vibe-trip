import asyncio
import httpx
import random
from decimal import Decimal
from datetime import time

# --- Configuration ---
BASE_URL = "http://localhost:8000/api/v1"
BASE_PASSWORD = "Password123!"
TOURIST_EMAIL = "tourist@example.com"
TOURIST_PASSWORD = "Password789!"

# --- Sample Data ---
ESTABLISHMENT_NAMES = [
    "Hotel Sol Radiante", "Posada Luna Mística", "Resort Montaña Azul", 
    "Cabañas Bosque Secreto", "Hostal El Viajero Feliz", "Apartamentos Vista al Mar",
    "Restaurante El Sabor Andino", "Café La Esquina Literaria", "Bar Noche Eterna",
    "Viñedo Sol Poniente"
]

ACTIVITIES = [
    {
        "titulo": "Suite de Lujo con Vista a la Montaña", "tipo": "alojamiento", "precio": Decimal("295.50"),
        "descripcion": "Una espaciosa suite con balcón privado y vistas panorámicas a las cumbres nevadas."
    },
    {
        "titulo": "Habitación Doble Estándar", "tipo": "alojamiento", "precio": Decimal("120.00"),
        "descripcion": "Habitación cómoda y acogedora, perfecta para dos personas."
    },
    {
        "titulo": "Cena Gourmet de 5 Platos", "tipo": "culinario", "precio": Decimal("150.00"),
        "descripcion": "Experiencia culinaria exclusiva con maridaje de vinos seleccionados por nuestro sommelier."
    },
    {
        "titulo": "Brunch Dominical con Mimosas", "tipo": "culinario", "precio": Decimal("55.00"),
        "descripcion": "Disfruta de un variado brunch con mimosas ilimitadas en nuestra terraza."
    },
    {
        "titulo": "Tour Guiado de Senderismo", "tipo": "experiencia", "precio": Decimal("75.00"),
        "descripcion": "Recorrido de 4 horas por los senderos del parque nacional con un guía experto."
    },
    {
        "titulo": "Clase de Cocina Regional", "tipo": "experiencia", "precio": Decimal("90.00"),
        "descripcion": "Aprende a preparar los platos más emblemáticos de la región con nuestros chefs."
    },
    {
        "titulo": "Degustación de Vinos Premium", "tipo": "experiencia", "precio": Decimal("110.00"),
        "descripcion": "Cata de 5 vinos de alta gama de nuestra cosecha privada."
    },
    {
        "titulo": "Acceso al Spa y Circuito de Aguas", "tipo": "experiencia", "precio": Decimal("85.00"),
        "descripcion": "Relájate en nuestro spa de clase mundial con sauna, baño turco y piscinas termales."
    },
    {
        "titulo": "Alquiler de Bicicleta de Montaña", "tipo": "experiencia", "precio": Decimal("40.00"),
        "descripcion": "Explora los alrededores a tu propio ritmo con nuestras bicicletas de montaña."
    },
    {
        "titulo": "Noche de Tapas y Vinos", "tipo": "culinario", "precio": Decimal("65.00"),
        "descripcion": "Una selección de las mejores tapas locales maridadas con vinos de la casa."
    }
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

async def create_establishment(client, email, password, name):
    print(f"--- Creating establishment: {name} ---")
    return await make_request(client, "POST", f"{BASE_URL}/establishments", 
                              json={"email": email, "password": password, "name": name})

async def login(client, email, password):
    print(f"--- Logging in as: {email} ---")
    data = {"username": email, "password": password}
    response_data = await make_request(client, "POST", f"{BASE_URL}/auth/token", data=data)
    if response_data:
        print("Login successful.")
        return response_data.get("access_token")
    return None

async def update_establishment_details(client, token, est_id, details):
    print(f"--- Updating details for establishment ID: {est_id} ---")
    headers = {"Authorization": f"Bearer {token}"}
    return await make_request(client, "PUT", f"{BASE_URL}/establishments/{est_id}", headers=headers, json=details)

async def update_establishment_location(client, token, est_id, location_data):
    print(f"--- Updating location for establishment ID: {est_id} ---")
    headers = {"Authorization": f"Bearer {token}"}
    return await make_request(client, "PUT", f"{BASE_URL}/establishments/{est_id}/location", headers=headers, json=location_data)

async def create_activity(client, token, activity_data):
    print(f"--- Creating activity: {activity_data['titulo']} ---")
    headers = {"Authorization": f"Bearer {token}"}
    # Convert Decimal to string for JSON
    activity_data['precio'] = str(activity_data['precio'])
    return await make_request(client, "POST", f"{BASE_URL}/activity/", headers=headers, json=activity_data)

async def create_opening_hours(client, est_id, hours_data):
    print(f"--- Creating opening hours for establishment ID: {est_id} ---")
    payload = {"establishment_id": est_id, **hours_data}
    for key, value in payload.items():
        if isinstance(value, time):
            payload[key] = value.isoformat()
    return await make_request(client, "POST", f"{BASE_URL}/establishment-opening-hours", json=payload)

async def create_tourist(client, email, password):
    print(f"--- Creating tourist: {email} ---")
    return await make_request(client, "POST", f"{BASE_URL}/tourists", 
                              json={"email": email, "password": password})

# --- Main Execution ---

async def main():
    """Main function to run the population script."""
    async with httpx.AsyncClient(timeout=20.0) as client:
        
        for i in range(10):
            est_num = 10 + i
            email = f"est{est_num}@example.com"
            name = ESTABLISHMENT_NAMES[i]
            
            # 1. Create Establishment
            establishment = await create_establishment(client, email, BASE_PASSWORD, name)
            if not establishment:
                print(f"Stopping: Failed to create establishment {name}.")
                continue
            
            est_id = establishment['id']

            # 2. Log in to get token
            token = await login(client, email, BASE_PASSWORD)
            if not token:
                print(f"Stopping: Failed to log in as {email}.")
                continue

            # 3. Update with detailed info (PUT)
            details_payload = {
                "contact_phone": f"+1-555-10{est_num}",
                "contact_email": f"contact@{name.lower().replace(' ', '')}.com",
                "website": f"https://www.{name.lower().replace(' ', '')}.com",
                "description": f"The best place in town for {ACTIVITIES[i]['tipo']}. We are {name}.",
                "type": "hotel" if ACTIVITIES[i]['tipo'] == 'alojamiento' else "restaurant",
                "social_networks": [f"https://instagram.com/{name.lower().replace(' ', '')}"]
            }
            await update_establishment_details(client, token, est_id, details_payload)

            # 4. Update location info (PUT)
            location_payload = {
                "place_id": f"ChIJ{random.randint(10000000000, 99999999999)}_w",
                "formatted_address": f"{100 + i} Main St, Cityville, Country",
                "latitude": 34.0522 + (i * 0.01),
                "longitude": -118.2437 + (i * 0.01),
                "country": "Country",
                "locality": "Cityville",
                "postal_code": f"900{est_num}",
                "additional_info": f"Floor {i+1}"
            }
            await update_establishment_location(client, token, est_id, location_payload)

            # 5. Create one Activity
            activity_payload = ACTIVITIES[i]
            activity_payload["telefono"] = f"+1-555-20{est_num}"
            activity_payload["email"] = f"activity{est_num}@example.com"
            await create_activity(client, token, activity_payload)

            # 6. Create Opening Hours
            hours_payload = {
                "monday_open_hour": time(9, 0), "monday_close_hour": time(18, 0),
                "tuesday_open_hour": time(9, 0), "tuesday_close_hour": time(18, 0),
                "wednesday_open_hour": time(9, 0), "wednesday_close_hour": time(18, 0),
                "thursday_open_hour": time(9, 0), "thursday_close_hour": time(18, 0),
                "friday_open_hour": time(9, 0), "friday_close_hour": time(23, 0),
                "saturday_open_hour": time(10, 0), "saturday_close_hour": time(23, 0),
                "sunday_open_hour": None, "sunday_close_hour": None,
            }
            await create_opening_hours(client, est_id, hours_payload)
            
            print("-" * 40)
            await asyncio.sleep(1) # Delay to avoid overwhelming the server

        # 7. Create a single Tourist
        await create_tourist(client, TOURIST_EMAIL, TOURIST_PASSWORD)
        
        # 8. Log in as the Tourist
        await login(client, TOURIST_EMAIL, TOURIST_PASSWORD)

        print("\n--- Data population script finished! ---")

if __name__ == "__main__":
    # NOTE: Ensure the VibeTrip backend server is running before executing this script.
    # It's recommended to start with a fresh, empty database.
    asyncio.run(main())