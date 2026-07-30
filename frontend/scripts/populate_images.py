import requests
import json
import os
import mimetypes

BASE_URL = "https://rpletec.fun/api/v1"
IMAGES_DIR = "scripts/img"
MAPPING_FILE = "scripts/image_mapping.json"

# Admin credentials (inferred from seed script)
ADMIN_USERNAME = "string"
ADMIN_PASSWORD = "string"

def get_admin_token():
    print(f"Logging in as {ADMIN_USERNAME}...")
    try:
        response = requests.post(
            f"{BASE_URL}/auth/token",
            data={"username": ADMIN_USERNAME, "password": ADMIN_PASSWORD},
            headers={"Content-Type": "application/x-www-form-urlencoded"}
        )
        response.raise_for_status()
        return response.json()["access_token"]
    except Exception as e:
        print(f"Failed to login: {e}")
        if hasattr(e, 'response') and e.response:
            print(f"Response: {e.response.text}")
        return None

def upload_image(entity_type, entity_id, filename, token):
    filepath = os.path.join(IMAGES_DIR, filename)
    if not os.path.exists(filepath):
        print(f"File not found: {filepath}")
        return False

    mime_type, _ = mimetypes.guess_type(filepath)
    if not mime_type:
        mime_type = "application/octet-stream"

    headers = {"Authorization": f"Bearer {token}"}
    
    url = ""
    files = {}
    
    if entity_type == "restaurant":
        url = f"{BASE_URL}/admin/restaurants/{entity_id}/images"
        files = {"file": (filename, open(filepath, "rb"), mime_type)}
    elif entity_type == "tour":
        url = f"{BASE_URL}/admin/tours/{entity_id}/images"
        files = {"file": (filename, open(filepath, "rb"), mime_type)}
    elif entity_type == "tour_agency":
        url = f"{BASE_URL}/admin/tours-agencies/{entity_id}/images"
        files = {"file": (filename, open(filepath, "rb"), mime_type)}
    elif entity_type == "owner":
        # Owner update is a PUT request with profile_picture field
        url = f"{BASE_URL}/admin/owners/{entity_id}"
        # For owner update, we might need to provide other fields or just the picture.
        # Based on typical FastAPI behavior, missing fields might be ignored or set to null.
        # Let's try sending just the profile_picture.
        # Note: The schema might require other fields. If this fails, we might need to fetch the owner first.
        files = {"profile_picture": (filename, open(filepath, "rb"), mime_type)}
        # We need to use requests.put for owner
        try:
            print(f"Uploading {filename} for {entity_type} {entity_id} to {url}...")
            response = requests.put(url, headers=headers, files=files)
            if response.status_code == 200:
                print(f"Success!")
                return True
            else:
                print(f"Failed: {response.status_code} - {response.text}")
                return False
        except Exception as e:
            print(f"Error: {e}")
            return False

    if not url:
        print(f"Unknown entity type: {entity_type}")
        return False

    try:
        print(f"Uploading {filename} for {entity_type} {entity_id} to {url}...")
        response = requests.post(url, headers=headers, files=files)
        if response.status_code in [200, 201]:
            print(f"Success!")
            return True
        else:
            print(f"Failed: {response.status_code} - {response.text}")
            return False
    except Exception as e:
        print(f"Error: {e}")
        return False
    finally:
        # Close the file
        if files:
            for _, (name, f, _) in files.items():
                f.close()

def main():
    token = get_admin_token()
    if not token:
        return

    with open(MAPPING_FILE, 'r') as f:
        mapping = json.load(f)

    for item in mapping:
        upload_image(item["type"], item["id"], item["file_name"], token)

if __name__ == "__main__":
    main()
