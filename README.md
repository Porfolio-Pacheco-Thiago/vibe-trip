# VibeTrip Backend

FastAPI backend for VibeTrip built with Python 3.11, async SQLAlchemy, and JWT authentication.

## Tech Stack

- **Python 3.11** - Modern Python with async/await support
- **FastAPI** - High-performance web framework with automatic API documentation
- **SQLAlchemy** - Async ORM for database operations
- **Alembic** - Database migration management
- **JWT** - JSON Web Tokens for authentication
- **SQLite** - Lightweight database for development
- **Docker** - Containerized deployment

## Setup

### Docker (Recommended)

```bash
# Clone the repository
git clone <your-repo-url>
cd vibetrip-backend

# Create environment file
echo "DATABASE_URL=sqlite+aiosqlite:///./data/dev.db" > .env

# Start the application
docker-compose up -d
```

The API will be available at `http://localhost:8000`

### Local Development

```bash
# Clone the repository
git clone <your-repo-url>
cd vibetrip-backend

# Create virtual environment
python3 -m venv .venv
source .venv/bin/activate  # On Windows: .venv\Scripts\activate

# Install dependencies
pip install -e .

# Create environment file
echo "DATABASE_URL=sqlite+aiosqlite:///./data/dev.db" > .env

# Run database migrations
alembic upgrade head

# Start the server
uvicorn vibetrip_backend.main:app --reload
```

The API will be available at `http://localhost:8000`