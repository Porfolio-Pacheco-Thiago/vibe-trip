#!/usr/bin/env python3
"""
Generate empty JSON template for database population.
Useful for creating additional seed data files.
"""
import json
import sys
from pathlib import Path


def generate_empty_template(num_restaurants=10, num_agencies=2, tours_per_agency=10, num_tourists=5, num_owners=3):
    """Generate empty JSON template with specified counts."""

    template = {
        "tourists": [
            {
                "email": f"tourist{i+1}@example.com",
                "password": "string.123",
                "first_name": f"Tourist",
                "last_name": f"{i+1}"
            }
            for i in range(num_tourists)
        ],
        "owners": [
            {
                "email": f"owner{i+1}@example.com",
                "password": "string.123",
                "name": f"Owner {i+1}",
                "formatted_address": "",
                "latitude": -34.6037,
                "longitude": -58.3816,
                "contact_phone": "",
                "contact_email": f"owner{i+1}@example.com",
                "website": "",
                "description": "",
                "country": "Argentina",
                "locality": "Buenos Aires",
                "postal_code": "",
                "profile_picture_path": None
            }
            for i in range(num_owners)
        ],
        "restaurants": [],
        "tour_agencies": [],
        "tours": []
    }

    # Generate restaurants distributed among owners
    for i in range(num_restaurants):
        owner_idx = i % num_owners
        template["restaurants"].append({
            "owner_email": f"owner{owner_idx + 1}@example.com",
            "title": f"Restaurant {i + 1}",
            "description": "",
            "capacity": 50,
            "contact_email": "",
            "contact_phone": "",
            "country": "Argentina",
            "locality": "Buenos Aires",
            "place_id": "",
            "postal_code": "",
            "additional_info": "",
            "formatted_address": "",
            "latitude": -34.6037,
            "longitude": -58.3816,
            "social_networks": [],
            "website": "",
            "opening_hours": {
                "capacity": 50,
                "duration": 2,
                "monday_open": "12:00",
                "monday_close": "23:00",
                "tuesday_open": "12:00",
                "tuesday_close": "23:00",
                "wednesday_open": "12:00",
                "wednesday_close": "23:00",
                "thursday_open": "12:00",
                "thursday_close": "23:00",
                "friday_open": "12:00",
                "friday_close": "00:00",
                "saturday_open": "12:00",
                "saturday_close": "00:00",
                "sunday_open": "12:00",
                "sunday_close": "22:00"
            },
            "images": []
        })

    # Generate tour agencies
    for i in range(num_agencies):
        owner_idx = i % num_owners
        template["tour_agencies"].append({
            "owner_email": f"owner{owner_idx + 1}@example.com",
            "title": f"Tour Agency {i + 1}",
            "description": "",
            "formatted_address": "",
            "latitude": -34.6037,
            "longitude": -58.3816,
            "contact_phone": "",
            "contact_email": "",
            "social_networks": [],
            "website": "",
            "country": "Argentina",
            "locality": "Buenos Aires",
            "place_id": "",
            "postal_code": "",
            "additional_info": "",
            "images": []
        })

    # Generate tours for each agency
    tour_counter = 1
    for agency_idx in range(num_agencies):
        for tour_idx in range(tours_per_agency):
            template["tours"].append({
                "agency_title": f"Tour Agency {agency_idx + 1}",
                "title": f"Tour {tour_counter}",
                "price": "50.00",
                "description": "",
                "capacity": 15,
                "country": "Argentina",
                "locality": "Buenos Aires",
                "place_id": "",
                "postal_code": "",
                "additional_info": "",
                "formatted_address": "",
                "latitude": -34.6037,
                "longitude": -58.3816,
                "opening_hours": {
                    "capacity": 15,
                    "duration": 3,
                    "monday_open": "09:00",
                    "monday_close": "17:00",
                    "tuesday_open": "09:00",
                    "tuesday_close": "17:00",
                    "wednesday_open": "09:00",
                    "wednesday_close": "17:00",
                    "thursday_open": "09:00",
                    "thursday_close": "17:00",
                    "friday_open": "09:00",
                    "friday_close": "17:00",
                    "saturday_open": "09:00",
                    "saturday_close": "18:00",
                    "sunday_open": "09:00",
                    "sunday_close": "18:00"
                },
                "images": []
            })
            tour_counter += 1

    return template


if __name__ == "__main__":
    output_file = sys.argv[1] if len(sys.argv) > 1 else "data/seed_data_empty.json"

    print(f"📝 Generating empty JSON template...")
    template = generate_empty_template()

    output_path = Path(output_file)
    output_path.parent.mkdir(parents=True, exist_ok=True)

    with open(output_path, 'w', encoding='utf-8') as f:
        json.dump(template, f, indent=2, ensure_ascii=False)

    print(f"✅ Template saved to: {output_file}")
    print(f"\n📊 Template structure:")
    print(f"   - {len(template['tourists'])} tourists")
    print(f"   - {len(template['owners'])} owners")
    print(f"   - {len(template['restaurants'])} restaurants")
    print(f"   - {len(template['tour_agencies'])} tour agencies")
    print(f"   - {len(template['tours'])} tours")
    print(f"\nYou can now edit this file and fill in the data!")
