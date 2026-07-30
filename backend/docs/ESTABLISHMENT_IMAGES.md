# Establishment Image Upload API

This document describes the image upload functionality for establishments (US-28).

## Endpoints

### Upload Image
**POST** `/api/v1/establishments/{establishment_id}/images`

Upload a new image to an establishment.

**Authentication**: Required (Establishment owner only)

**Request**:
- Content-Type: `multipart/form-data`
- Body parameter: `file` (image file)

**Supported formats**: JPEG, PNG, WebP, GIF

**Limits**:
- Maximum file size: 5 MB
- Maximum images per establishment: 20

**Response** (201 Created):
```json
{
  "id": 1,
  "establishment_id": 1,
  "image_url": "uploads/establishments/1_abc123.jpg",
  "original_filename": "restaurant.jpg",
  "file_size": 1048576,
  "mime_type": "image/jpeg",
  "message": "Imagen subida exitosamente"
}
```

**Error responses**:
- `400 Bad Request`: Invalid file type, file too large, or image limit reached
- `403 Forbidden`: Not authorized (wrong establishment owner or not authenticated)
- `404 Not Found`: Establishment not found

### Get Images
**GET** `/api/v1/establishments/{establishment_id}/images`

Retrieve all images for an establishment.

**Authentication**: Not required (public endpoint)

**Response** (200 OK):
```json
[
  {
    "id": 1,
    "establishment_id": 1,
    "image_url": "uploads/establishments/1_abc123.jpg",
    "original_filename": "restaurant.jpg",
    "file_size": 1048576,
    "mime_type": "image/jpeg",
    "created_at": "2025-10-26T05:30:00Z"
  },
  {
    "id": 2,
    "establishment_id": 1,
    "image_url": "uploads/establishments/1_def456.png",
    "original_filename": "menu.png",
    "file_size": 524288,
    "mime_type": "image/png",
    "created_at": "2025-10-26T05:35:00Z"
  }
]
```

**Error responses**:
- `404 Not Found`: Establishment not found

### Get Image File
**GET** `/api/v1/establishments/{establishment_id}/images/{image_id}/file`

Retrieve the actual image file (binary data) to display in the frontend.

**Authentication**: Not required (public endpoint)

**Response** (200 OK):
- Returns the image file with appropriate `Content-Type` header
- Content-Type: `image/jpeg`, `image/png`, etc. (based on the uploaded file)
- Content-Disposition: Contains the original filename

**Error responses**:
- `404 Not Found`: Image not found or file does not exist on disk

### Delete Image
**DELETE** `/api/v1/establishments/{establishment_id}/images/{image_id}`

Delete a specific image from an establishment.

**Authentication**: Required (Establishment owner only)

**Response** (204 No Content): Empty body on success

**Error responses**:
- `403 Forbidden`: Not authorized (wrong establishment owner or not authenticated)
- `404 Not Found`: Image or establishment not found

## Database Schema

The `establishment_images` table stores image metadata:

| Column | Type | Description |
|--------|------|-------------|
| `id` | INTEGER | Primary key |
| `establishment_id` | INTEGER | Foreign key to establishments table |
| `image_url` | VARCHAR(500) | Path to the stored image file |
| `original_filename` | VARCHAR(255) | Original filename uploaded by user |
| `file_size` | INTEGER | File size in bytes |
| `mime_type` | VARCHAR(100) | MIME type (e.g., image/jpeg) |
| `created_at` | TIMESTAMP | When the image was uploaded |

## File Storage

Images are stored locally in the `uploads/establishments/` directory with unique filenames in the format:
```
{establishment_id}_{uuid}.{extension}
```

Example: `uploads/establishments/1_abc123-def456-789012.jpg`

## Example Usage

### Upload an image (using curl)
```bash
curl -X POST \
  http://localhost:8000/api/v1/establishments/1/images \
  -H "Authorization: Bearer YOUR_JWT_TOKEN" \
  -F "file=@/path/to/image.jpg"
```

### Get all images for an establishment
```bash
curl http://localhost:8000/api/v1/establishments/1/images
```

### Get the actual image file
```bash
# Download the image file
curl http://localhost:8000/api/v1/establishments/1/images/1/file -o image.jpg

# Or display in browser/frontend by using the URL directly:
# http://localhost:8000/api/v1/establishments/1/images/1/file
```

### Frontend Usage
In your frontend application, you can display images using the file endpoint:

```html
<!-- HTML -->
<img src="http://localhost:8000/api/v1/establishments/1/images/1/file" alt="Restaurant image" />
```

```javascript
// React/JavaScript
const ImageGallery = ({ establishmentId }) => {
  const [images, setImages] = useState([]);
  
  useEffect(() => {
    // Fetch image metadata
    fetch(`http://localhost:8000/api/v1/establishments/${establishmentId}/images`)
      .then(res => res.json())
      .then(data => setImages(data));
  }, [establishmentId]);
  
  return (
    <div>
      {images.map(image => (
        <img 
          key={image.id}
          src={`http://localhost:8000/api/v1/establishments/${establishmentId}/images/${image.id}/file`}
          alt={image.original_filename}
        />
      ))}
    </div>
  );
};
```

### Delete an image
```bash
curl -X DELETE \
  http://localhost:8000/api/v1/establishments/1/images/5 \
  -H "Authorization: Bearer YOUR_JWT_TOKEN"
```

## Security Considerations

1. **Authorization**: Only the establishment owner can upload or delete images
2. **File type validation**: Only image files are accepted
3. **File size limit**: Maximum 5 MB per image
4. **Quantity limit**: Maximum 20 images per establishment
5. **Unique filenames**: UUID prevents filename collisions
6. **Cascade deletion**: Images are deleted when establishment is deleted (database level)

## Testing

The implementation includes 15 comprehensive unit tests covering:
- Successful image upload
- Multiple image uploads
- File type validation
- File size limits
- Image quantity limits
- Authorization checks
- Image retrieval
- Image deletion
- Error handling

Run tests with:
```bash
pytest tests/test_establishment_images.py -v
```
