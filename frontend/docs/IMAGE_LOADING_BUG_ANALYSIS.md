# Image Loading Bug Analysis

## Overview
This document summarizes the process and issues encountered while identifying, downloading, and populating images for the VibeTrip application. It serves as a guide for future image population tasks and debugging.

## Process Summary

### 1. Identification
*   **Tool:** `check_images.py`
*   **Method:** Fetched entity lists (restaurants, tours, agencies, owners) from the production API (`https://rpletec.fun/api/v1`).
*   **Logic:** Checked for null or invalid image URLs in the API response.
*   **Result:** Identified that nearly all entities were missing images.

### 2. Sourcing
*   **Source:** Wikimedia Commons (free-to-use images).
*   **Strategy:**
    *   **Specific Matches:** Searched for exact entity names (e.g., "Casa Rosada", "Jardín Japonés").
    *   **Generic Fallbacks:** Used representative images for generic entities (e.g., "Bus icon" for agencies, "Pizza" for generic food).
    *   **Mapping:** Created a manual mapping in `download_images.py` linking entity IDs to specific image filenames.

### 3. Downloading
*   **Tool:** `download_images.py`
*   **Method:**
    *   Used `Special:FilePath` URLs from Wikimedia Commons.
    *   Included a `User-Agent` header (required by Wikimedia).
    *   Saved images to `docs/` and later `scripts/img/`.
*   **Output:** `docs/image_mapping.json` (maps entity ID -> filename).

### 4. Processing (The Fixes)
*   **Issue 1: SVG Support:** The API rejected `.svg` files (used for icons).
    *   **Fix:** Switched to downloading `.png` versions of the icons.
*   **Issue 2: File Size:** The API has a 5MB limit. High-res Wikimedia images often exceeded this.
    *   **Fix:** Created `scripts/resize_images.py` using `PIL` (Pillow) to resize images > 4.5MB to a max dimension of 1920px and compress them.
*   **Addition:** Populated images for 7 additional restaurants (Rufino, Nicky Harrison, Los Remanseros, Bodegon del Fuerte, El Club de la Milanesa, El Patio Porteño, Jardin Japones) using generic/representative images where specific ones were unavailable.

### 5. Population
*   **Tool:** `scripts/populate_images.py`
*   **Method:**
    *   Authenticates as admin using provided credentials.
    *   Reads `docs/image_mapping.json`.
    *   Uploads images to the corresponding admin endpoints (e.g., `/api/v1/admin/restaurants/{id}/images`).
    *   Handles different entity types (POST for images, PUT for owner profile pictures).

## Key Learnings & Recommendations
1.  **Always Check API Limits:** Verify file type and size limits before bulk uploading.
2.  **Use PNG/JPG:** Avoid SVGs for image uploads unless explicitly supported.
3.  **Resize Before Upload:** Implement client-side or script-side resizing to ensure files are within limits (aim for < 4MB).
4.  **Map Early:** Create a solid mapping of Entity ID -> Image Source before starting the download process.
5.  **Handle 404s:** Some entities in the list might be deleted or invalid; the script should gracefully handle 404 errors during upload.

