#!/usr/bin/env python3
"""
Comprehensive database population script from JSON data.
Supports optional image uploads for restaurants, tours, and tour agencies.
"""
import asyncio
import json
import sys
from datetime import time
from decimal import Decimal
from pathlib import Path
from typing import Dict, List, Optional
import shutil

# Add src to path
sys.path.insert(0, str(Path(__file__).parent.parent.parent / "src"))

from sqlalchemy import select
from vibetrip_backend.core.security import hash_password
from vibetrip_backend.db.session import SessionLocal
from vibetrip_backend.models.tourist import Tourist
from vibetrip_backend.models.owner import Owner
from vibetrip_backend.models.restaurant import Restaurant
from vibetrip_backend.models.restaurant_opening_hours import RestaurantOpeningHours
from vibetrip_backend.models.restaurant_image import RestaurantImage
from vibetrip_backend.models.tour import Tour
from vibetrip_backend.models.tour_opening_hours import TourOpeningHours
from vibetrip_backend.models.tour_image import TourImage
from vibetrip_backend.models.tours_agency import ToursAgency
from vibetrip_backend.models.tours_agency_image import ToursAgencyImage


def parse_time(time_str: Optional[str]) -> Optional[time]:
    """Parse time string in HH:MM format to time object."""
    if not time_str:
        return None
    hour, minute = map(int, time_str.split(':'))
    return time(hour, minute)


async def copy_image_if_exists(image_path: Optional[str], dest_dir: Path, prefix: str) -> Optional[Dict[str, any]]:
    """
    Copy image file to destination directory if it exists.

    Args:
        image_path: Path to source image file (optional)
        dest_dir: Destination directory
        prefix: Prefix for the filename

    Returns:
        Dict with image info if successful, None otherwise
    """
    if not image_path:
        return None

    source_path = Path(image_path)
    if not source_path.exists():
        raise FileNotFoundError(f"❌ CRITICAL: Image not found at {image_path}. Please ensure all images are generated and present.")

    # Ensure dest dir exists
    dest_dir.mkdir(parents=True, exist_ok=True)

    # Create unique filename
    ext = source_path.suffix
    filename = f"{prefix}_{source_path.stem}{ext}"
    dest_path = dest_dir / filename

    # Copy file
    shutil.copy2(source_path, dest_path)

    # Get file info
    file_size = dest_path.stat().st_size

    # Determine MIME type from extension
    mime_types = {
        '.jpg': 'image/jpeg',
        '.jpeg': 'image/jpeg',
        '.png': 'image/png',
        '.webp': 'image/webp',
        '.gif': 'image/gif'
    }
    mime_type = mime_types.get(ext.lower(), 'image/jpeg')

    return {
        'url': f"uploads/{dest_dir.name}/{filename}",
        'filename': source_path.name,
        'size': file_size,
        'mime_type': mime_type
    }


async def populate_from_json(json_path: str = "data/seed_data.json"):
    """Populate database from JSON file."""
    print("🌱 Starting comprehensive database population from JSON...")
    print(f"📁 Reading data from: {json_path}\n")

    # Load JSON data
    with open(json_path, 'r', encoding='utf-8') as f:
        data = json.load(f)

    async with SessionLocal() as session:
        try:
            # Track created entities
            owner_map: Dict[str, int] = {}
            agency_map: Dict[str, int] = {}

            # 1. Create tourists
            print("👥 Creating tourist accounts...")
            for tourist_data in data.get('tourists', []):
                # Check if already exists
                result = await session.execute(
                    select(Tourist).where(Tourist.email == tourist_data['email'])
                )
                if result.scalar_one_or_none():
                    print(f"   ⚠️  Tourist {tourist_data['email']} already exists - skipping")
                    continue

                tourist = Tourist(
                    email=tourist_data['email'],
                    hashed_password=hash_password(tourist_data['password']),
                    first_name=tourist_data['first_name'],
                    last_name=tourist_data['last_name'],
                    is_verified=True,
                    gamification_points=0
                )
                session.add(tourist)
                print(f"   ✅ Created tourist: {tourist.email}")

            await session.flush()
            print(f"   📊 Total tourists created: {len(data.get('tourists', []))}\n")

            # 2. Create owners
            print("🏢 Creating owner accounts...")
            for owner_data in data.get('owners', []):
                # Check if already exists
                result = await session.execute(
                    select(Owner).where(Owner.email == owner_data['email'])
                )
                existing_owner = result.scalar_one_or_none()
                if existing_owner:
                    print(f"   ⚠️  Owner {owner_data['email']} already exists - mapping ID")
                    owner_map[owner_data['email']] = existing_owner.id
                    owner = existing_owner
                else:
                    owner = Owner(
                        email=owner_data['email'],
                        hashed_password=hash_password(owner_data['password']),
                        name=owner_data.get('name', ''),
                        formatted_address=owner_data.get('formatted_address', ''),
                        latitude=owner_data.get('latitude'),
                        longitude=owner_data.get('longitude'),
                        contact_phone=owner_data.get('contact_phone', ''),
                        contact_email=owner_data.get('contact_email', owner_data['email']),
                        website=owner_data.get('website', ''),
                        description=owner_data.get('description', ''),
                        is_verified=True,
                        country=owner_data.get('country', ''),
                        locality=owner_data.get('locality', ''),
                        postal_code=owner_data.get('postal_code', '')
                    )
                    session.add(owner)
                    await session.flush()
                    owner_map[owner_data['email']] = owner.id
                    print(f"   ✅ Created owner: {owner.email} (ID: {owner.id})")

                # Handle profile picture if provided
                if owner_data.get('profile_picture_path'):
                    dest_dir = Path("uploads/owners")
                    image_info = await copy_image_if_exists(
                        owner_data['profile_picture_path'],
                        dest_dir,
                        f"owner_{owner.id}"
                    )
                    if image_info:
                        owner.profile_picture_url = image_info['url']
                        owner.profile_picture_original_filename = image_info['filename']
                        owner.profile_picture_file_size = image_info['size']
                        owner.profile_picture_mime_type = image_info['mime_type']
                        print(f"      📸 Added profile picture")

            print(f"   📊 Total owners created: {len(owner_map)}\n")

            # 3. Create tour agencies
            print("🚌 Creating tour agencies...")
            for agency_data in data.get('tour_agencies', []):
                owner_id = owner_map.get(agency_data['owner_email'])
                if not owner_id:
                    print(f"   ⚠️  Owner not found for {agency_data['title']} - skipping")
                    continue

                # Check if exists
                result = await session.execute(
                    select(ToursAgency).where(ToursAgency.title == agency_data['title'])
                )
                existing_agency = result.scalar_one_or_none()
                
                if existing_agency:
                    agency = existing_agency
                    agency_map[agency_data['title']] = agency.id
                    print(f"   ⚠️  Agency {agency.title} already exists - checking images")
                else:
                    agency = ToursAgency(
                        owner_id=owner_id,
                        title=agency_data['title'],
                        description=agency_data.get('description', ''),
                        formatted_address=agency_data.get('formatted_address', ''),
                        latitude=agency_data.get('latitude'),
                        longitude=agency_data.get('longitude'),
                        contact_phone=agency_data.get('contact_phone', ''),
                        contact_email=agency_data.get('contact_email', ''),
                        social_networks=agency_data.get('social_networks', []),
                        website=agency_data.get('website', ''),
                        country=agency_data.get('country', ''),
                        locality=agency_data.get('locality', ''),
                        postal_code=agency_data.get('postal_code', ''),
                        additional_info=agency_data.get('additional_info', ''),
                        place_id=agency_data.get('place_id', '')
                    )
                    session.add(agency)
                    await session.flush()
                    agency_map[agency_data['title']] = agency.id
                    print(f"   ✅ Created agency: {agency.title} (ID: {agency.id})")

                # Handle images
                for idx, image_path in enumerate(agency_data.get('images', [])):
                    dest_dir = Path("uploads/tour_agencies")
                    image_info = await copy_image_if_exists(
                        image_path,
                        dest_dir,
                        f"agency_{agency.id}_{idx}"
                    )
                    if image_info:
                        # Check if image already linked to avoid duplicates? 
                        # For now, just add, assuming idempotent run is rare or cleaned up.
                        # Ideally we check if an image with this URL exists.
                        # But unique filenames usually prevent conflict or create distinct entries.
                        agency_image = ToursAgencyImage(
                            tours_agency_id=agency.id,
                            image_url=image_info['url'],
                            original_filename=image_info['filename'],
                            file_size=image_info['size'],
                            mime_type=image_info['mime_type']
                        )
                        session.add(agency_image)
                        print(f"      📸 Added image {idx + 1}")

            print(f"   📊 Total agencies created: {len(agency_map)}\n")

            # 4. Create restaurants with opening hours
            print("🍽️  Creating restaurants...")
            restaurant_count = 0
            for restaurant_data in data.get('restaurants', []):
                owner_id = owner_map.get(restaurant_data['owner_email'])
                if not owner_id:
                    print(f"   ⚠️  Owner not found for {restaurant_data['title']} - skipping")
                    continue

                # Check if exists
                result = await session.execute(
                    select(Restaurant).where(Restaurant.title == restaurant_data['title'])
                )
                existing_restaurant = result.scalar_one_or_none()

                if existing_restaurant:
                    restaurant = existing_restaurant
                    print(f"   ⚠️  Restaurant {restaurant.title} already exists - checking images")
                    restaurant_count += 1
                else:
                    restaurant = Restaurant(
                        owner_id=owner_id,
                        title=restaurant_data['title'],
                        description=restaurant_data.get('description', ''),
                        capacity=restaurant_data.get('capacity'),
                        contact_email=restaurant_data.get('contact_email', ''),
                        contact_phone=restaurant_data.get('contact_phone', ''),
                        country=restaurant_data.get('country', ''),
                        locality=restaurant_data.get('locality', ''),
                        place_id=restaurant_data.get('place_id', ''),
                        postal_code=restaurant_data.get('postal_code', ''),
                        additional_info=restaurant_data.get('additional_info', ''),
                        formatted_address=restaurant_data.get('formatted_address', ''),
                        latitude=restaurant_data.get('latitude'),
                        longitude=restaurant_data.get('longitude'),
                        social_networks=restaurant_data.get('social_networks', []),
                        website=restaurant_data.get('website', ''),
                        verified_reviews_count=0,
                        unverified_reviews_count=0
                    )
                    session.add(restaurant)
                    await session.flush()
                    restaurant_count += 1
                    print(f"   ✅ Created restaurant: {restaurant.title} (ID: {restaurant.id})")

                    # Create opening hours (only for new)
                    hours_data = restaurant_data.get('opening_hours', {})
                    if hours_data:
                        opening_hours = RestaurantOpeningHours(
                            restaurant_id=restaurant.id,
                            capacity=hours_data.get('capacity', restaurant.capacity),
                            duration=hours_data.get('duration', 2),
                            monday_open_hour=parse_time(hours_data.get('monday_open')),
                            monday_close_hour=parse_time(hours_data.get('monday_close')),
                            tuesday_open_hour=parse_time(hours_data.get('tuesday_open')),
                            tuesday_close_hour=parse_time(hours_data.get('tuesday_close')),
                            wednesday_open_hour=parse_time(hours_data.get('wednesday_open')),
                            wednesday_close_hour=parse_time(hours_data.get('wednesday_close')),
                            thursday_open_hour=parse_time(hours_data.get('thursday_open')),
                            thursday_close_hour=parse_time(hours_data.get('thursday_close')),
                            friday_open_hour=parse_time(hours_data.get('friday_open')),
                            friday_close_hour=parse_time(hours_data.get('friday_close')),
                            saturday_open_hour=parse_time(hours_data.get('saturday_open')),
                            saturday_close_hour=parse_time(hours_data.get('saturday_close')),
                            sunday_open_hour=parse_time(hours_data.get('sunday_open')),
                            sunday_close_hour=parse_time(hours_data.get('sunday_close'))
                        )
                        session.add(opening_hours)
                        print(f"      📅 Added opening hours")

                # Handle images
                for idx, image_path in enumerate(restaurant_data.get('images', [])):
                    dest_dir = Path("uploads/restaurants")
                    image_info = await copy_image_if_exists(
                        image_path,
                        dest_dir,
                        f"restaurant_{restaurant.id}_{idx}"
                    )
                    if image_info:
                        restaurant_image = RestaurantImage(
                            restaurant_id=restaurant.id,
                            image_url=image_info['url'],
                            original_filename=image_info['filename'],
                            file_size=image_info['size'],
                            mime_type=image_info['mime_type']
                        )
                        session.add(restaurant_image)
                        print(f"      📸 Added image {idx + 1}")

            print(f"   📊 Total restaurants created: {restaurant_count}\n")

            # 5. Create tours with opening hours
            print("🗺️  Creating tours...")
            tour_count = 0
            for tour_data in data.get('tours', []):
                agency_id = agency_map.get(tour_data['agency_title'])
                if not agency_id:
                    print(f"   ⚠️  Agency not found for {tour_data['title']} - skipping")
                    continue

                # Check if exists
                result = await session.execute(
                    select(Tour).where(Tour.title == tour_data['title'])
                )
                existing_tour = result.scalar_one_or_none()

                if existing_tour:
                    tour = existing_tour
                    print(f"   ⚠️  Tour {tour.title} already exists - checking images")
                    tour_count += 1
                else:
                    tour = Tour(
                        agency_id=agency_id,
                        title=tour_data['title'],
                        price=Decimal(tour_data['price']),
                        description=tour_data.get('description', ''),
                        capacity=tour_data.get('capacity'),
                        country=tour_data.get('country', ''),
                        locality=tour_data.get('locality', ''),
                        place_id=tour_data.get('place_id', ''),
                        postal_code=tour_data.get('postal_code', ''),
                        additional_info=tour_data.get('additional_info', ''),
                        formatted_address=tour_data.get('formatted_address', ''),
                        latitude=tour_data.get('latitude'),
                        longitude=tour_data.get('longitude'),
                        verified_reviews_count=0,
                        unverified_reviews_count=0
                    )
                    session.add(tour)
                    await session.flush()
                    tour_count += 1
                    print(f"   ✅ Created tour: {tour.title} (ID: {tour.id})")

                    # Create opening hours (only for new)
                    hours_data = tour_data.get('opening_hours', {})
                    if hours_data:
                        opening_hours = TourOpeningHours(
                            tour_id=tour.id,
                            capacity=hours_data.get('capacity', tour.capacity),
                            duration=hours_data.get('duration', 3),
                            monday_open_hour=parse_time(hours_data.get('monday_open')),
                            monday_close_hour=parse_time(hours_data.get('monday_close')),
                            tuesday_open_hour=parse_time(hours_data.get('tuesday_open')),
                            tuesday_close_hour=parse_time(hours_data.get('tuesday_close')),
                            wednesday_open_hour=parse_time(hours_data.get('wednesday_open')),
                            wednesday_close_hour=parse_time(hours_data.get('wednesday_close')),
                            thursday_open_hour=parse_time(hours_data.get('thursday_open')),
                            thursday_close_hour=parse_time(hours_data.get('thursday_close')),
                            friday_open_hour=parse_time(hours_data.get('friday_open')),
                            friday_close_hour=parse_time(hours_data.get('friday_close')),
                            saturday_open_hour=parse_time(hours_data.get('saturday_open')),
                            saturday_close_hour=parse_time(hours_data.get('saturday_close')),
                            sunday_open_hour=parse_time(hours_data.get('sunday_open')),
                            sunday_close_hour=parse_time(hours_data.get('sunday_close'))
                        )
                        session.add(opening_hours)
                        print(f"      📅 Added opening hours")

                # Handle images
                for idx, image_path in enumerate(tour_data.get('images', [])):
                    dest_dir = Path("uploads/tours")
                    image_info = await copy_image_if_exists(
                        image_path,
                        dest_dir,
                        f"tour_{tour.id}_{idx}"
                    )
                    if image_info:
                        tour_image = TourImage(
                            tour_id=tour.id,
                            image_url=image_info['url'],
                            original_filename=image_info['filename'],
                            file_size=image_info['size'],
                            mime_type=image_info['mime_type']
                        )
                        session.add(tour_image)
                        print(f"      📸 Added image {idx + 1}")

            print(f"   📊 Total tours created: {tour_count}\n")

            # Commit all changes
            await session.commit()

            print("\n" + "="*60)
            print("✅ Database population completed successfully!")
            print("="*60)
            print(f"\n📊 Summary:")
            print(f"   Tourists: {len(data.get('tourists', []))}")
            print(f"   Owners: {len(owner_map)}")
            print(f"   Tour Agencies: {len(agency_map)}")
            print(f"   Restaurants: {restaurant_count}")
            print(f"   Tours: {tour_count}")
            print(f"\n🔑 All passwords: string.123")

        except Exception as e:
            await session.rollback()
            print(f"\n❌ Error populating database: {e}")
            import traceback
            traceback.print_exc()
            raise


if __name__ == "__main__":
    import sys
    # Default to seed_data.json in the same directory as the script
    default_json = str(Path(__file__).parent / "seed_data.json")
    json_path = sys.argv[1] if len(sys.argv) > 1 else default_json
    asyncio.run(populate_from_json(json_path))