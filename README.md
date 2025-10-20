# vibetrip-backend

FastAPI backend for VibeTrip. Built with async SQLAlchemy, JWT auth, and all that good stuff.

## Quick Start

You can run this project either locally with Python or with Docker. Choose your preferred method:

### Option A: Docker (Recommended for consistency)

```bash
# Clone the repo
git clone <repo-url>
cd vibetrip-backend

# Setup environment
cp .env.example .env
# Edit .env with your config (see Environment Setup below)

# Start with Docker Compose (includes SQLite database)
docker-compose up -d

# View logs
docker-compose logs -f

# Stop when done
docker-compose down
```

The application will be available at:
- Backend API: http://localhost:8000
- API Documentation: http://localhost:8000/docs

### Option B: Local Development

You need Python 3.11+ installed. We'll set everything up in a virtual environment to keep it isolated.

### Option 1: Using uv (recommended - fast)

```bash
# Clone the repo
git clone <repo-url>
cd vibetrip-backend

# Install uv locally (no global install needed)
# This creates a local binary you can use
curl -LsSf https://astral.sh/uv/install.sh | sh

# Create virtual environment and install dependencies
uv venv
source .venv/bin/activate  # On Windows: .venv\Scripts\activate
uv sync

# Setup environment
cp .env.example .env
# Edit .env with your config (see below)

# Run migrations
alembic upgrade head

# Start the server
uvicorn vibetrip_backend.main:app --reload
```

### Option 2: Using standard Python venv + pip

```bash
# Clone the repo
git clone <repo-url>
cd vibetrip-backend

# Create virtual environment
python3 -m venv .venv
source .venv/bin/activate  # On Windows: .venv\Scripts\activate

# Upgrade pip
pip install --upgrade pip

# Install dependencies
pip install -e .

# Setup environment
cp .env.example .env
# Edit .env with your config (see below)

# Run migrations
alembic upgrade head

# Start the server
uvicorn vibetrip_backend.main:app --reload
```

**Important**: Always activate the virtual environment before working on the project:
```bash
source .venv/bin/activate  # On Windows: .venv\Scripts\activate
```

Server runs at `http://localhost:8000`. API docs at `http://localhost:8000/docs`.

### What's uv?

`uv` is a modern Python package manager written in Rust - it's like `pip` but significantly faster. Both options above do the same thing:
- **uv**: Faster installs, built-in virtual environment management, lockfile support (`uv.lock`)
- **pip**: Standard Python package manager, works everywhere, slower but reliable

Either option works fine. Use uv if you want speed, use pip if you prefer the standard tooling.

## Environment Setup

Copy `.env.example` to `.env` and configure:

### For Local Development (SQLite)
```bash
APP_NAME=VibeTrip API
ENV=dev
JWT_SECRET=your-super-secret-key-change-this  # REQUIRED: Change in production!
DATABASE_URL=sqlite+aiosqlite:///./dev.db      # SQLite for local dev
```

### For Docker Development (SQLite)
```bash
APP_NAME=VibeTrip API
ENV=dev
JWT_SECRET=your-super-secret-key-change-this  # REQUIRED: Change in production!
DATABASE_URL=sqlite+aiosqlite:///./dev.db      # SQLite for Docker too
```

**Important**: The `DATABASE_URL` must use async drivers:
- SQLite: `sqlite+aiosqlite:///./dev.db`
- PostgreSQL: `postgresql+asyncpg://user:password@localhost/dbname`

## Project Structure

```
src/vibetrip_backend/
├── api/v1/              # API endpoints (versioned)
│   ├── router.py        # Main router that includes all endpoint modules
│   └── auth.py          # /signup and /login endpoints
├── core/
│   ├── config.py        # Settings (loads from .env)
│   └── security.py      # JWT stuff
├── db/
│   ├── base.py          # SQLAlchemy Base
│   └── session.py       # Async session factory
├── models/              # SQLAlchemy models
│   ├── user.py
│   └── establishment.py
└── schemas/             # Pydantic schemas for request/response
    └── auth.py
```

## Development

**First, always activate your virtual environment:**
```bash
source .venv/bin/activate  # On Windows: .venv\Scripts\activate
```

You'll know it's activated when you see `(.venv)` in your terminal prompt.

When you're done working, deactivate it:
```bash
deactivate
```

### Running the server

```bash
# Make sure virtual environment is activated first!
uvicorn vibetrip_backend.main:app --reload
```

The `--reload` flag auto-restarts on code changes.

### Database migrations

We use Alembic for migrations. After changing any models (with virtual environment activated):

```bash
# Create migration
alembic revision --autogenerate -m "describe your changes"

# Review the generated file in alembic/versions/

# Apply migration
alembic upgrade head

# Rollback if needed
alembic downgrade -1
```

**Important**: When you add a new model, import it in `src/vibetrip_backend/models/__init__.py` so Alembic can detect it.

### Code style

We use `ruff` for linting and formatting:

```bash
# Check for issues
ruff check .

# Auto-fix issues
ruff check --fix .

# Format code
ruff format .
```

Type checking with mypy:

```bash
mypy src/
```

Run these before committing. Eventually we'll add pre-commit hooks.

### Adding new dependencies

**If using uv:**
```bash
# Add a new package
uv add package-name

# Add a dev dependency
uv add --dev package-name

# This automatically updates pyproject.toml and uv.lock
```

**If using pip:**
```bash
# Install the package
pip install package-name

# Add it manually to pyproject.toml under dependencies = [...]

# Reinstall to ensure it's picked up
pip install -e .
```

## API Overview

All endpoints are under `/api/v1`.

### Authentication

**POST /api/v1/auth/signup**
```json
{
  "email": "user@example.com",
  "password": "your-password"
}
```
Returns a JWT token. Password must be at least 8 characters.

**POST /api/v1/auth/login**
```json
{
  "email": "user@example.com",
  "password": "your-password"
}
```
Returns a JWT token if credentials are valid.

Response format:
```json
{
  "access_token": "eyJ...",
  "token_type": "bearer"
}
```

Use the token in subsequent requests:
```
Authorization: Bearer <token>
```

## Architecture Notes

### Async all the things

This project uses async/await everywhere for database operations. All routes are async, all DB queries use `AsyncSession`. Don't mix sync and async SQLAlchemy code.

Example:
```python
async def some_endpoint(db: AsyncSession = Depends(get_session)):
    result = await db.execute(select(User).where(User.email == email))
    user = result.scalar_one_or_none()
```

### Adding new endpoints

1. Create a new module in `api/v1/` (e.g., `api/v1/posts.py`)
2. Define your router: `router = APIRouter()`
3. Add your endpoints to the router
4. Include it in `api/v1/router.py`:
   ```python
   from . import posts
   api_router.include_router(posts.router, prefix="/posts", tags=["posts"])
   ```

### Adding new models

1. Create model in `models/` inheriting from `Base`
2. Import it in `models/__init__.py`
3. Create migration: `alembic revision --autogenerate -m "add model"`
4. Apply migration: `alembic upgrade head`

## Database

Currently using SQLite for development (check `dev.db`). For production, switch to PostgreSQL by updating `DATABASE_URL` in `.env`:

```
DATABASE_URL=postgresql+asyncpg://user:password@localhost/vibetrip
```

## Security

- Passwords are hashed with Argon2 (via passlib)
- JWT tokens expire after 24 hours (configurable via `ACCESS_TOKEN_EXPIRE_MINUTES`)
- **Never commit your `.env` file** - it's in `.gitignore` for a reason
- Change `JWT_SECRET` in production to a strong random value

## Contributing

1. Create a feature branch
2. Make your changes
3. Run linting: `ruff check --fix . && ruff format .`
4. Run type checking: `mypy src/`
5. Create a PR

Keep PRs focused and add tests when we have the testing infrastructure set up.