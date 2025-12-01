
import json
import os
import time
import requests
from pathlib import Path

# Constants
BASE_DIR = Path(__file__).parent
SOURCE_IMAGES_DIR = BASE_DIR / "source_images"
JSON_OUTPUT_PATH = BASE_DIR / "seed_data.json"

def ensure_directories():
    (SOURCE_IMAGES_DIR / "owners").mkdir(parents=True, exist_ok=True)
    (SOURCE_IMAGES_DIR / "restaurants").mkdir(parents=True, exist_ok=True)
    (SOURCE_IMAGES_DIR / "agencies").mkdir(parents=True, exist_ok=True)
    (SOURCE_IMAGES_DIR / "tours").mkdir(parents=True, exist_ok=True)

def download_image(url, path):
    if path.exists():
        print(f"Image already exists: {path}")
        return True
    
    print(f"Downloading {url} to {path}...")
    try:
        # Use a random parameter to prevent caching if we were calling the same URL, 
        # but we are calling different keywords.
        response = requests.get(url, timeout=10)
        if response.status_code == 200:
            with open(path, 'wb') as f:
                f.write(response.content)
            time.sleep(0.5) # Respect rate limits
            return True
    except Exception as e:
        print(f"Failed to download {url}: {e}")
    return False

def generate_data():
    tourists = []
    for i in range(1, 6):
        tourists.append({
            "email": f"tourist{i}@example.com",
            "password": "string.123",
            "first_name": f"Tourist",
            "last_name": f"{i}"
        })

    owners_data = [
        {
            "name": "Juan Carlos",
            "location": "Mendoza, Argentina",
            "lat": -32.8894, "lng": -68.8458,
            "keywords": "winery,man,argentina",
            "country": "Argentina", "locality": "Mendoza"
        },
        {
            "name": "Gabriela Silva",
            "location": "Rio de Janeiro, Brazil",
            "lat": -22.9068, "lng": -43.1729,
            "keywords": "woman,brazil,beach",
            "country": "Brazil", "locality": "Rio de Janeiro"
        },
        {
            "name": "Ahmed Hassan",
            "location": "Cairo, Egypt",
            "lat": 30.0444, "lng": 31.2357,
            "keywords": "man,egypt,desert",
            "country": "Egypt", "locality": "Cairo"
        },
        {
            "name": "Kenji Tanaka",
            "location": "Kyoto, Japan",
            "lat": 35.0116, "lng": 135.7681,
            "keywords": "man,japan,traditional",
            "country": "Japan", "locality": "Kyoto"
        },
        {
            "name": "Marie Dubois",
            "location": "Paris, France",
            "lat": 48.8566, "lng": 2.3522,
            "keywords": "woman,paris,chef",
            "country": "France", "locality": "Paris"
        }
    ]

    owners = []
    restaurants = []
    agencies = []
    tours = []

    # Global counters for image filenames
    rest_count = 0
    agency_count = 0
    tour_count = 0

    for idx, owner_info in enumerate(owners_data):
        owner_id = idx + 1
        owner_email = f"owner{owner_id}@example.com"
        
        # Owner Image
        owner_img_path = SOURCE_IMAGES_DIR / "owners" / f"owner_{owner_id}.jpg"
        download_image(f"https://loremflickr.com/800/600/{owner_info['keywords'].replace(' ', ',')}", owner_img_path)

        owners.append({
            "email": owner_email,
            "password": "string.123",
            "name": owner_info["name"],
            "formatted_address": owner_info["location"],
            "latitude": owner_info["lat"],
            "longitude": owner_info["lng"],
            "contact_phone": "+1234567890",
            "contact_email": owner_email,
            "website": f"https://owner{owner_id}.com",
            "description": f"Experienced tourism professional in {owner_info['locality']}.",
            "country": owner_info["country"],
            "locality": owner_info["locality"],
            "postal_code": "1000",
            "profile_picture_path": str(owner_img_path.relative_to(BASE_DIR.parent.parent))
        })

        # 4 Restaurants per owner
        restaurant_types = ["Fine Dining", "Casual", "Traditional", "Street Food"]
        for i in range(4):
            rest_count += 1
            r_type = restaurant_types[i]
            rest_title = f"{owner_info['locality']} {r_type} {i+1}"
            
            # Restaurant Image
            rest_img_path = SOURCE_IMAGES_DIR / "restaurants" / f"restaurant_{rest_count}.jpg"
            download_image(f"https://loremflickr.com/800/600/restaurant,food,{owner_info['locality']}", rest_img_path)

            restaurants.append({
                "owner_email": owner_email,
                "title": rest_title,
                "description": f"A wonderful {r_type} experience in the heart of {owner_info['locality']}. Offering authentic flavors and a great atmosphere.",
                "capacity": 50,
                "contact_email": f"rest{rest_count}@example.com",
                "contact_phone": "+1234567890",
                "country": owner_info["country"],
                "locality": owner_info["locality"],
                "formatted_address": f"Street {rest_count}, {owner_info['locality']}",
                "latitude": owner_info["lat"] + (0.001 * i), # Slight offset
                "longitude": owner_info["lng"] + (0.001 * i),
                "social_networks": ["instagram", "facebook"],
                "website": f"https://restaurant{rest_count}.com",
                "opening_hours": {
                    "monday_open": "09:00", "monday_close": "22:00",
                    "tuesday_open": "09:00", "tuesday_close": "22:00",
                    "wednesday_open": "09:00", "wednesday_close": "22:00",
                    "thursday_open": "09:00", "thursday_close": "22:00",
                    "friday_open": "09:00", "friday_close": "23:00",
                    "saturday_open": "10:00", "saturday_close": "23:00",
                    "sunday_open": "10:00", "sunday_close": "21:00"
                },
                "images": [str(rest_img_path.relative_to(BASE_DIR.parent.parent))]
            })

        # 2 Agencies per owner
        agency_types = ["Adventures", "Cultural Tours"]
        for i in range(2):
            agency_count += 1
            a_type = agency_types[i]
            agency_title = f"{owner_info['locality']} {a_type} Agency"
            
            # Agency Image
            agency_img_path = SOURCE_IMAGES_DIR / "agencies" / f"agency_{agency_count}.jpg"
            download_image(f"https://loremflickr.com/800/600/travel,bus,{owner_info['locality']}", agency_img_path)

            agencies.append({
                "owner_email": owner_email,
                "title": agency_title,
                "description": f"Premier {a_type.lower()} agency in {owner_info['locality']}.",
                "formatted_address": f"Avenue {agency_count}, {owner_info['locality']}",
                "latitude": owner_info["lat"] + (0.005 * i),
                "longitude": owner_info["lng"] + (0.005 * i),
                "contact_phone": "+1234567890",
                "contact_email": f"agency{agency_count}@example.com",
                "country": owner_info["country"],
                "locality": owner_info["locality"],
                "images": [str(agency_img_path.relative_to(BASE_DIR.parent.parent))]
            })

            # 5 Tours per Agency
            for j in range(5):
                tour_count += 1
                tour_title = f"{owner_info['locality']} Experience {tour_count}"
                
                # Tour Image
                tour_img_path = SOURCE_IMAGES_DIR / "tours" / f"tour_{tour_count}.jpg"
                # Use varied keywords based on count to get different images
                keywords = ["landscape", "city", "mountain", "nature", "landmark"]
                keyword = keywords[j % len(keywords)]
                download_image(f"https://loremflickr.com/800/600/{keyword},{owner_info['locality']}", tour_img_path)

                tours.append({
                    "agency_title": agency_title,
                    "title": tour_title,
                    "price": 50.0 + (10 * j),
                    "description": f"An unforgettable {keyword} tour in {owner_info['locality']}. Includes guide and transport.",
                    "capacity": 15,
                    "country": owner_info["country"],
                    "locality": owner_info["locality"],
                    "formatted_address": f"Start Point {tour_count}, {owner_info['locality']}",
                    "latitude": owner_info["lat"] + (0.002 * j),
                    "longitude": owner_info["lng"] + (0.002 * j),
                    "opening_hours": {
                        "monday_open": "08:00", "monday_close": "18:00",
                        "tuesday_open": "08:00", "tuesday_close": "18:00",
                        "wednesday_open": "08:00", "wednesday_close": "18:00",
                        "thursday_open": "08:00", "thursday_close": "18:00",
                        "friday_open": "08:00", "friday_close": "18:00",
                        "saturday_open": "09:00", "saturday_close": "17:00",
                        "sunday_open": "09:00", "sunday_close": "17:00"
                    },
                    "images": [str(tour_img_path.relative_to(BASE_DIR.parent.parent))]
                })

    data = {
        "tourists": tourists,
        "owners": owners,
        "restaurants": restaurants,
        "tour_agencies": agencies,
        "tours": tours
    }

    with open(JSON_OUTPUT_PATH, "w") as f:
        json.dump(data, f, indent=2)
    
    print(f"Successfully generated {JSON_OUTPUT_PATH}")

if __name__ == "__main__":
    ensure_directories()
    generate_data()
