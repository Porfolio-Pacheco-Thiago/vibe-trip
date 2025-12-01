import requests
import json
import os

BASE_URL = "https://rpletec.fun/api/v1"

def check_url(url):
    if not url:
        return False
    try:
        if not url.startswith('http'):
            # Handle relative URLs if necessary, though API usually returns full or we construct it
            # Assuming the API returns what needs to be checked.
            # If it's relative, we might need to prepend something.
            # Based on api-config.ts, images might be relative.
            url = f"http://localhost:8000{url}" if url.startswith('/') else url
            
        response = requests.head(url, timeout=5)
        return response.status_code == 200
    except:
        return False

def get_entities(endpoint):
    try:
        response = requests.get(f"{BASE_URL}/{endpoint}")
        if response.status_code == 200:
            return response.json()
        print(f"Failed to fetch {endpoint}: {response.status_code}")
        return []
    except Exception as e:
        print(f"Error fetching {endpoint}: {e}")
        return []

def main():
    missing_images = []

    # Check Restaurants
    print("Checking Restaurants...")
    restaurants = get_entities("restaurants/")
    for r in restaurants:
        # Assuming 'images' is a list or 'image' is a string. 
        # Need to check the schema. RestaurantOut usually has 'images'.
        # Let's inspect one if possible.
        # If 'images' is empty, it's a missing image.
        # If 'images' has items, check if they are valid.
        
        has_valid_image = False
        images = r.get('images', [])
        if images:
            for img in images:
                # img might be an object with 'image_url' or just a string
                url = img.get('image_url') if isinstance(img, dict) else img
                if check_url(url):
                    has_valid_image = True
                    break
        
        if not has_valid_image:
            missing_images.append({
                "type": "restaurant",
                "id": str(r.get('id')),
                "title": r.get('name') or r.get('title')
            })

    # Check Tours
    print("Checking Tours...")
    tours = get_entities("tours/")
    for t in tours:
        has_valid_image = False
        images = t.get('images', [])
        if images:
            for img in images:
                url = img.get('image_url') if isinstance(img, dict) else img
                if check_url(url):
                    has_valid_image = True
                    break
        
        if not has_valid_image:
            missing_images.append({
                "type": "tour",
                "id": str(t.get('id')),
                "title": t.get('title') or t.get('name')
            })

    # Check Tour Agencies
    # We might not have a direct list endpoint. 
    # But if we have tours, they have 'agency_id'. We can fetch agencies by ID.
    # Or maybe there is a list endpoint I missed.
    # Let's try fetching agencies from the tours we found.
    print("Checking Tour Agencies...")
    agency_ids = set()
    for t in tours:
        if 'agency_id' in t:
            agency_ids.add(t['agency_id'])
            
    for aid in agency_ids:
        # Fetch agency details
        try:
            resp = requests.get(f"{BASE_URL}/tours-agencies/{aid}")
            if resp.status_code == 200:
                agency = resp.json()
                has_valid_image = False
                images = agency.get('images', [])
                if images:
                    for img in images:
                        url = img.get('image_url') if isinstance(img, dict) else img
                        if check_url(url):
                            has_valid_image = True
                            break
                if not has_valid_image:
                    missing_images.append({
                        "type": "tour_agency",
                        "id": str(agency.get('id')),
                        "title": agency.get('name') or agency.get('title')
                    })
        except:
            pass

    # Check Owners
    # Owners are harder to find. Maybe from restaurants/agencies?
    # Restaurants have 'owner_id'.
    print("Checking Owners...")
    owner_ids = set()
    for r in restaurants:
        if 'owner_id' in r:
            owner_ids.add(r['owner_id'])
    
    # Also from agencies
    # We need to check if agencies have owner_id.
    
    for oid in owner_ids:
        try:
            resp = requests.get(f"{BASE_URL}/owners/{oid}")
            if resp.status_code == 200:
                owner = resp.json()
                # Check profile picture
                # OwnerOut might have 'profile_picture' or similar
                # Let's assume 'profile_picture'
                url = owner.get('profile_picture')
                if not check_url(url):
                     missing_images.append({
                        "type": "owner",
                        "id": str(owner.get('id')),
                        "title": f"{owner.get('first_name')} {owner.get('last_name')}"
                    })
        except:
            pass

    print(json.dumps(missing_images, indent=2))

if __name__ == "__main__":
    main()
