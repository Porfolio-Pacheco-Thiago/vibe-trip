import requests
import os
import time

def fetch_image(url, path):
    try:
        response = requests.get(url, stream=True, timeout=10)
        response.raise_for_status()
        with open(path, 'wb') as f:
            for chunk in response.iter_content(chunk_size=8192):
                f.write(chunk)
        print(f"Downloaded: {path}")
        return True
    except requests.exceptions.RequestException as e:
        print(f"Error downloading {url} to {path}: {e}")
        return False

def main():
    # Get the directory where the script is located
    script_dir = os.path.dirname(os.path.abspath(__file__))
    base_dir = os.path.join(script_dir, 'source_images')
    
    # Ensure directories exist
    os.makedirs(os.path.join(base_dir, 'owners'), exist_ok=True)
    os.makedirs(os.path.join(base_dir, 'restaurants'), exist_ok=True)
    os.makedirs(os.path.join(base_dir, 'tours'), exist_ok=True)
    os.makedirs(os.path.join(base_dir, 'agencies'), exist_ok=True)
    
    # Owners (3 images)
    print("Fetching owner images...")
    for i in range(3):
        url = "https://loremflickr.com/800/600/person,portrait?random=" + str(time.time())
        path = os.path.join(base_dir, 'owners', f'owner_{i+1}.jpg')
        fetch_image(url, path)
        time.sleep(0.5) # Be kind to the server

    # Restaurants (10 images)
    print("\nFetching restaurant images...")
    for i in range(10):
        url = "https://loremflickr.com/800/600/restaurant,food,buenosaires?random=" + str(time.time())
        path = os.path.join(base_dir, 'restaurants', f'restaurant_{i+1}.jpg')
        fetch_image(url, path)
        time.sleep(0.5)

    # Tour Agencies (2 images)
    print("\nFetching tour agency images...")
    for i in range(2):
        url = "https://loremflickr.com/800/600/bus,travel,agency,buenosaires?random=" + str(time.time())
        path = os.path.join(base_dir, 'agencies', f'agency_{i+1}.jpg')
        fetch_image(url, path)
        time.sleep(0.5)

    # Tours (20 images)
    print("\nFetching tour images...")
    for i in range(20):
        url = "https://loremflickr.com/800/600/tourism,buenosaires,argentina,landscape?random=" + str(time.time())
        path = os.path.join(base_dir, 'tours', f'tour_{i+1}.jpg')
        fetch_image(url, path)
        time.sleep(0.5)

if __name__ == "__main__":
    main()
