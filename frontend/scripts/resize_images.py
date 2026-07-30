import os
from PIL import Image

IMAGES_DIR = "scripts/img"
MAX_SIZE_MB = 4.5
MAX_DIMENSION = 1920

def resize_images():
    for filename in os.listdir(IMAGES_DIR):
        filepath = os.path.join(IMAGES_DIR, filename)
        if not os.path.isfile(filepath):
            continue
            
        try:
            size_mb = os.path.getsize(filepath) / (1024 * 1024)
            if size_mb > MAX_SIZE_MB:
                print(f"Resizing {filename} ({size_mb:.2f} MB)...")
                with Image.open(filepath) as img:
                    # Resize if dimensions are huge
                    if img.width > MAX_DIMENSION or img.height > MAX_DIMENSION:
                        img.thumbnail((MAX_DIMENSION, MAX_DIMENSION))
                    
                    # Save with compression
                    # Handle different modes (e.g. RGBA to RGB for JPEG)
                    if img.mode in ("RGBA", "P"):
                        img = img.convert("RGB")
                        
                    img.save(filepath, "JPEG", quality=85, optimize=True)
                
                new_size_mb = os.path.getsize(filepath) / (1024 * 1024)
                print(f"  -> New size: {new_size_mb:.2f} MB")
        except Exception as e:
            print(f"Error processing {filename}: {e}")

if __name__ == "__main__":
    resize_images()
