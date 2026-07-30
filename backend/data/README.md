# Database Population from JSON

This directory contains scripts and data files for populating the database with comprehensive seed data.

## 📁 Files

- **`seed_data.json`**: Main seed data file with structure for 5 tourists, 3 owners, 10 restaurants, 2 tour agencies, and 20 tours
- **`../scripts/populate_from_json.py`**: Main population script
- **`../scripts/generate_empty_template.py`**: Helper script to generate new empty templates

## 🚀 Quick Start

### 1. Fill in the Data

Edit `seed_data.json` and replace the empty strings with your actual data:

```bash
# Open the file in your favorite editor
nano data/seed_data.json
# or
code data/seed_data.json
```

**Required fields to fill:**
- Restaurants: `description`, `contact_email`, `contact_phone`, `formatted_address`, etc.
- Tours: `description`, `formatted_address`, `place_id`, etc.
- Tour Agencies: `description`, `formatted_address`, `contact_phone`, etc.
- Owners: `formatted_address`, `contact_phone`, `description`, etc.

### 2. (Optional) Add Images

If you have images, specify their paths in the JSON:

```json
{
  "title": "La Parrilla Argentina",
  "images": [
    "path/to/restaurant1-image1.jpg",
    "path/to/restaurant1-image2.jpg"
  ]
}
```

**Supported formats:** JPG, JPEG, PNG, WebP, GIF

### 3. Run the Population Script

```bash
# From the project root
python scripts/populate_from_json.py data/seed_data.json

# Or with Docker
docker compose exec vibetrip-backend python scripts/populate_from_json.py data/seed_data.json
```

## 📊 Data Structure

### Tourists
```json
{
  "email": "tourist1@example.com",
  "password": "string.123",
  "first_name": "Tourist",
  "last_name": "One"
}
```

### Owners
```json
{
  "email": "owner1@example.com",
  "password": "string.123",
  "name": "Owner One",
  "formatted_address": "123 Main St, Buenos Aires",
  "latitude": -34.6037,
  "longitude": -58.3816,
  "contact_phone": "+54 11 1234-5678",
  "contact_email": "owner1@example.com",
  "website": "https://example.com",
  "description": "Description here",
  "country": "Argentina",
  "locality": "Buenos Aires",
  "postal_code": "C1001",
  "profile_picture_path": "path/to/image.jpg"
}
```

### Restaurants
```json
{
  "owner_email": "owner1@example.com",
  "title": "Restaurant Name",
  "description": "Restaurant description",
  "capacity": 50,
  "contact_email": "restaurant@example.com",
  "contact_phone": "+54 11 1234-5678",
  "formatted_address": "Address here",
  "latitude": -34.6037,
  "longitude": -58.3816,
  "social_networks": ["https://instagram.com/restaurant"],
  "website": "https://restaurant.com",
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
    "sunday_open": null,
    "sunday_close": null
  },
  "images": ["path/to/image1.jpg", "path/to/image2.jpg"]
}
```

**Note:** Set `sunday_open` and `sunday_close` to `null` if closed on Sundays.

### Tour Agencies
```json
{
  "owner_email": "owner1@example.com",
  "title": "Tour Agency Name",
  "description": "Agency description",
  "formatted_address": "Address here",
  "latitude": -34.6037,
  "longitude": -58.3816,
  "contact_phone": "+54 11 1234-5678",
  "contact_email": "agency@example.com",
  "social_networks": ["https://instagram.com/agency"],
  "website": "https://agency.com",
  "country": "Argentina",
  "locality": "Buenos Aires",
  "place_id": "",
  "postal_code": "",
  "additional_info": "",
  "images": ["path/to/image1.jpg"]
}
```

### Tours
```json
{
  "agency_title": "Tour Agency 1",
  "title": "Tour Name",
  "price": "50.00",
  "description": "Tour description",
  "capacity": 15,
  "formatted_address": "Meeting point address",
  "latitude": -34.6037,
  "longitude": -58.3816,
  "country": "Argentina",
  "locality": "Buenos Aires",
  "place_id": "",
  "postal_code": "",
  "additional_info": "",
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
  "images": ["path/to/image1.jpg"]
}
```

## 🛠️ Advanced Usage

### Generate a New Empty Template

```bash
python scripts/generate_empty_template.py data/my_custom_seed.json
```

### Customize Template Generation

Edit `generate_empty_template.py` and modify the counts:

```python
template = generate_empty_template(
    num_restaurants=20,  # Change to 20 restaurants
    num_agencies=5,      # Change to 5 agencies
    tours_per_agency=15, # 15 tours per agency
    num_tourists=10,     # 10 tourists
    num_owners=5         # 5 owners
)
```

### Partial Population

You can create separate JSON files for different purposes:

```bash
# Populate only tourists and owners
python scripts/populate_from_json.py data/users_only.json

# Populate only restaurants
python scripts/populate_from_json.py data/restaurants_only.json
```

## 📝 Notes

### Account Credentials

All accounts use the same password: **`string.123`**

**Tourist accounts:**
- tourist1@example.com
- tourist2@example.com
- tourist3@example.com
- tourist4@example.com
- tourist5@example.com

**Owner accounts:**
- owner1@example.com
- owner2@example.com
- owner3@example.com

### Opening Hours Format

- Use 24-hour time format: `"HH:MM"` (e.g., `"09:00"`, `"23:30"`)
- Use `null` for closed days
- Times past midnight should use hour values > 23 (e.g., `"00:00"`, `"01:00"`, `"02:00"`)

### Image Handling

- Images are **optional**
- If image path is invalid or file doesn't exist, it will be skipped with a warning
- Images are copied to `uploads/` directory with unique names
- Supported formats: JPG, JPEG, PNG, WebP, GIF
- Images can be absolute or relative paths

### Idempotency

The script checks for existing entities and skips them:
- Tourists: checked by email
- Owners: checked by email
- Other entities: created each time (be careful with duplicates)

### Distribution

With default settings:
- **Owner 1**: Restaurants 1-3, Tour Agency 1 (Tours 1-10)
- **Owner 2**: Restaurants 4-6, Tour Agency 2 (Tours 11-20)
- **Owner 3**: Restaurants 7-10

## 🐛 Troubleshooting

### "Owner not found" error
Make sure the `owner_email` in restaurants/agencies matches an email in the `owners` array.

### "Agency not found" error
Make sure the `agency_title` in tours matches the `title` field in `tour_agencies` array.

### Image not copying
- Check that the image path is correct
- Ensure the file exists
- Verify file extension is supported (jpg, jpeg, png, webp, gif)
- Check file permissions

### Database errors
- Ensure migrations are up to date: `alembic upgrade head`
- Check database connectivity
- Verify all required fields are provided

## 🔄 Re-running the Script

The script is **partially idempotent**:
- ✅ Tourists and owners will be skipped if they already exist
- ⚠️ Restaurants, tours, and agencies will be created again

**To reset the database:**
```bash
# Backup first!
# Then drop and recreate tables
alembic downgrade base
alembic upgrade head

# Or just delete test data manually through SQL
```

## 📚 Examples

See `seed_data.json` for a complete example with:
- 5 tourists
- 3 owners
- 10 restaurants (distributed among owners)
- 2 tour agencies
- 20 tours (10 per agency)
- All with opening hours configured
- Empty fields ready for you to fill in

Happy populating! 🎉
