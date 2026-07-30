# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

VibeTrip is a FastAPI-based backend application using SQLAlchemy with async support, Alembic for migrations, and JWT-based authentication. The project uses `uv` as the package manager and follows a modular architecture pattern.

## Development Setup

**Prerequisites**: Python 3.11+, `uv` package manager

**Install dependencies**:
```bash
uv sync
```

**Environment configuration**: Copy `.env.example` to `.env` and update values:
- `DATABASE_URL`: Database connection string (defaults to SQLite for dev)
- `JWT_SECRET`: Secret key for JWT token generation (must change in production)
- `APP_NAME`, `ENV`: Application metadata

## Common Commands

**Run development server**:
```bash
uvicorn vibetrip_backend.main:app --reload
```

**Linting and formatting** (using ruff):
```bash
ruff check .
ruff format .
```

**Type checking**:
```bash
mypy src/
```

**Database migrations**:
```bash
# Create a new migration
alembic revision --autogenerate -m "description"

# Apply migrations
alembic upgrade head

# Downgrade one revision
alembic downgrade -1
```

## Docker Setup

**Prerequisites**: Docker and Docker Compose installed

**Run with Docker**:
```bash
# Build and start the application
docker compose up -d

# View logs
docker compose logs -f

# Stop the application
docker compose down
```

**Environment Variables**:
The Docker setup uses environment variables from `.env`:
- `DATABASE_URL`: PostgreSQL connection string
- `JWT_SECRET`: Secret key for JWT tokens
- `ENV`: Environment (dev/production)
- `POPULATE_DB`: Set to `true` to populate database with test data on startup (default: true)

**Database Population**:

The application includes an automatic database population script (`scripts/populate_db.py`) that runs on container startup when `POPULATE_DB=true`. This script creates test data for development:

**Test Accounts:**
- **Tourist**: `tourist@example.com` / `string.123`
- **Owner**: `owner@example.com` / `string.123`

**Test Establishments:**

1. **La Parrilla Argentina** (Restaurant)
   - Location: Av. Córdoba 5436, Palermo Soho, Buenos Aires
   - Capacity: 80 people
   - Hours: Mon-Thu (12:00-23:00), Fri-Sat (12:00-00:00), Sun (12:00-22:00)
   - Cuisine: Argentine steakhouse with premium beef cuts and wine selection

2. **Sushi Zen** (Restaurant)
   - Location: Av. Santa Fe 4820, Palermo Hollywood, Buenos Aires
   - Capacity: 50 people
   - Hours: Mon-Thu (18:00-23:30), Fri-Sat (18:00-00:30), Sun (18:00-23:00)
   - Cuisine: Modern Japanese with fresh sashimi and creative rolls

3. **Historic Buenos Aires Walking Tour** (Tour)
   - Location: Av. 9 de Julio (Meeting at Obelisco), Buenos Aires
   - Capacity: 15 people
   - Duration: 3 hours
   - Hours: Mon-Fri (9:00-17:00), Sat-Sun (9:00-18:00)
   - Description: Explore Plaza de Mayo, Casa Rosada, and San Telmo

4. **Tigre Delta Boat Experience** (Tour)
   - Location: Paseo Victorica 100, Tigre, Buenos Aires
   - Capacity: 20 people
   - Duration: 6 hours (full-day tour)
   - Hours: Daily (9:00-15:00)
   - Description: Navigate waterways, visit artisan markets, includes lunch and transportation

**Availability System:**

The application uses two types of models for managing availability:

1. **Opening Hours** (`RestaurantOpeningHours`, `TourOpeningHours`):
   - Defines weekly operating schedule (open/close times for each day)
   - Specifies default capacity and slot duration
   - All test establishments have opening hours configured

2. **Slots** (`RestaurantSlot`, `TourSlot`):
   - Tracks real-time capacity for specific dates and times
   - Only created when reservations are made
   - If no slot exists for a date, use the max capacity from opening hours

**Manual Database Population**:
```bash
# Run the populate script manually (inside container)
docker compose exec vibetrip-backend python scripts/populate_db.py

# Or clear existing data and re-populate
docker compose down
docker compose up -d
```

**Note**: The populate script is idempotent - it checks if test data already exists and skips creation if found. This prevents duplicate entries on multiple runs.

## Architecture

### Directory Structure

```
src/vibetrip_backend/
├── api/v1/          # API endpoints, versioned
│   ├── router.py    # Main API router aggregator
│   └── auth.py      # Authentication endpoints (/signup, /login)
├── core/            # Core configuration and utilities
│   ├── config.py    # Settings using pydantic-settings (reads from .env)
│   └── security.py  # JWT token creation
├── db/              # Database configuration
│   ├── base.py      # SQLAlchemy Base class
│   └── session.py   # Async session factory and dependency
├── models/          # SQLAlchemy ORM models
│   ├── user.py      # User model
│   └── establishment.py
└── schemas/         # Pydantic schemas for request/response
    └── auth.py      # Auth-related schemas (SignupIn, LoginIn, TokenOut)
```

### Key Architectural Patterns

**Async-first design**: All database operations use SQLAlchemy async sessions (`AsyncSession`). Always use `await` for database queries and commits.

**Dependency injection**: FastAPI's `Depends()` is used for database sessions and other dependencies. The `get_session()` generator in `db/session.py` yields async sessions.

**Settings management**: Configuration is centralized in `core/config.py` using `pydantic-settings.BaseSettings`, which automatically loads from `.env` files.

**API versioning**: Endpoints are versioned under `/api/v1`. New versions should follow the same pattern.

**Password hashing**: Uses Argon2 via `passlib`. Password hashing logic is in `api/v1/auth.py` with an 8-character minimum requirement.

**JWT authentication**: Tokens are created in `core/security.py` with configurable expiration (default 24 hours). The subject (`sub`) contains the user ID as a string.

### Database Patterns

**Model registration**: All models must inherit from `vibetrip_backend.db.base.Base` and be imported in `vibetrip_backend/models/__init__.py` for Alembic to detect them.

**Migration workflow**:
1. Modify models in `models/`
2. Run `alembic revision --autogenerate -m "description"`
3. Review generated migration in `alembic/versions/`
4. Run `alembic upgrade head`

**Alembic configuration**: `alembic/env.py` is configured to use async engines and reads `DATABASE_URL` from settings. The database URL should use async drivers (e.g., `sqlite+aiosqlite://` or `postgresql+asyncpg://`).

### Authentication Flow

1. **Signup** (`POST /api/v1/auth/signup`):
   - Validates email format (uses `EmailStr`)
   - Checks for existing user
   - Hashes password with Argon2
   - Creates user record
   - Returns JWT token

2. **Login** (`POST /api/v1/auth/login`):
   - Looks up user by email
   - Verifies password against hashed version
   - Returns JWT token on success

## Multi-Repository Setup and GitHub Project

VibeTrip is organized across multiple repositories with a shared GitHub Project board:

### Repository Structure

- **`fedepagnotta/gdsi-G13-2C2025`**: Main repository containing all user stories and product backlog
  - Contains: Product backlog, estimation documents, user stories
  - All issues are created here as the source of truth
  - Located at: `docs/product_backlog.md` and `docs/Estimation.md`

- **`fedepagnotta/vibetrip-backend`**: This repository (backend implementation)
  - Contains: FastAPI backend code
  - Backend-specific technical implementation

- **Frontend repository**: (separate repo for frontend code)
  - Frontend-specific technical implementation

### GitHub Project Integration

All repositories share a single GitHub Project board (https://github.com/users/fedepagnotta/projects/1) that tracks issues across all repos. The project provides a unified view of work regardless of which repository the issue belongs to.

**Project Board Columns:**
- **Backlog**: New issues not yet started
- **In progress**: Currently being worked on
- **Ready to test**: Implementation complete, awaiting testing
- **Ready**: Tested and ready for deployment
- **Done**: Completed and deployed

**Project Custom Fields:**
All user stories in the project must have these fields configured:

1. **Backend** (Single Select):
   - `Back: pending` - Backend work not started or in progress
   - `Back: Done` - Backend implementation complete

2. **Frontend** (Single Select):
   - `Front: pending` - Frontend work not started or in progress
   - `Front: Done` - Frontend implementation complete

3. **Estimate** (Number): Story points (1, 2, 3, 5, etc.)

4. **Priority** (Single Select): P0 (highest), P1, P2 (lowest)
   - Note: This is separate from the priority labels

5. **Size** (Single Select): XS, S, M, L, XL

6. **Start date** and **End date**: Sprint planning dates

**Issue Setup Pattern (from "In Progress" issues):**

A fully setup issue ready for work must have:
- ✅ Title in format: `US-X: Description`
- ✅ Priority label: `must-have`, `should-have`, or `could-have`
- ✅ Estimate field: Story points (numeric value)
- ✅ Backend field: Set to `Back: pending` or `Back: Done`
- ✅ Frontend field: Set to `Front: pending` or `Front: Done`
- ✅ Start date: Sprint start date
- ✅ End date: Sprint end date
- ✅ Status: Moved to appropriate column
- ✅ Sprint label: e.g., `s2` for Sprint 2

### Issue Management Best Practices

**For User Stories (in gdsi-G13-2C2025):**
- Keep high-level user stories in the main repo
- Include business acceptance criteria
- Use story point labels (`1-SP`, `2-SP`, `3-SP`, `5-SP`) AND set the Estimate field
- Tag with priority: `must-have`, `should-have`, `could-have`
- These represent "what" needs to be built from a user perspective
- All user stories are added to GitHub Project #1 (https://github.com/users/fedepagnotta/projects/1)
- Follow the standard user story template (see below)

**For Backend Implementation Issues:**
When implementing a user story in the backend, create implementation-specific issues using this format:

```markdown
# [BE] US-X: Technical title

Implements fedepagnotta/gdsi-G13-2C2025#X

## Technical Story
Brief description of backend-specific work

## Backend-Specific Acceptance Criteria
- [ ] API endpoint implementation details
- [ ] Database model changes
- [ ] Validation requirements
- [ ] Error handling
- [ ] Unit tests
- [ ] Integration tests
- [ ] Migration requirements

## Story Points: X SP (technical complexity)
```

**Naming Convention:**
- User stories: `US-X: Title` (in main repo)
- Backend tasks: `[BE] US-X: Technical title` (prefix with [BE])
- Frontend tasks: `[FE] US-X: Technical title` (prefix with [FE])

**Linking Issues:**
- Always reference the main user story in the body: `Implements fedepagnotta/gdsi-G13-2C2025#X`
- Use GitHub's auto-linking by mentioning issue numbers
- This creates bidirectional visibility in the shared project

**Story Points Distinction:**
- Main repo story points = business value/complexity (from user perspective)
- Implementation repo story points = technical effort (work required)
- **Important constraint**: The sum of implementation story points (backend + frontend + other) should be equal to or less than the original user story points
- This ensures technical breakdown doesn't inflate the original estimate
- Example: US-1 has 2 SP → Backend implementation can be 1 SP + Frontend implementation 1 SP = 2 SP total
- If technical work exceeds the original estimate, re-evaluate the user story estimation

### User Story Template

All user stories in the main repository must follow this format:

```markdown
**User Story:** US-X
**Prioridad:** Must have / Should have / Could have

**Como** [role: turista/local/dueño]
**Quiero** [action/feature]
**Para** [benefit/goal]

## Criterios de aceptación

- Detailed acceptance criterion 1
- Detailed acceptance criterion 2
- Error handling requirements
- Validation requirements
- Success feedback requirements
```

**Example (US-1):**
```markdown
**User Story:** US-1
**Prioridad:** Must have

**Como** turista/local
**Quiero** registrar una cuenta con mi correo y una contraseña
**Para** poder acceder a la plataforma

## Criterios de aceptación

- El sistema debe permitir un nuevo registro con un correo electrónico y una contraseña como campos mínimos.
- El registro se realiza en formato formulario y debe permitir los campos opcionales: nombre y apellido.
- La contraseña debe cumplir los requisitos mínimos de seguridad establecidos:
  - La contraseña debe tener al menos 8 caracteres
  - La contraseña debe tener al menos un carácter especial
  - La contraseña debe tener al menos un número
- Si el correo ya existe, se debe mostrar un mensaje de error.
- Si la contraseña no cumple los requisitos, se debe mostrar un mensaje de error.
- Si el registro es exitoso, la cuenta queda creada y asociada al correo ingresado.
- Tras un registro exitoso, se debe notificar al usuario que la cuenta fue creada.
```

### Labels Strategy

**In Main Repository (gdsi-G13-2C2025):**

Priority labels (required):
- `must-have` - Must have priority
- `should-have` - Should have priority
- `could-have` - Could have priority

Story point labels (optional but recommended):
- `1-SP` - 1 Story Point
- `2-SP` - 2 Story Points
- `3-SP` - 3 Story Points
- `5-SP` - 5 Story Points

Sprint labels:
- `s2` - Sprint 2
- etc.

Standard labels:
- `bug`, `documentation`, `enhancement`, etc.

**In Implementation Repositories (vibetrip-backend, frontend):**
- Use standard GitHub labels
- Can add component labels: `auth`, `booking`, `reviews`, `search`, etc.

**Note on Story Points:** Story points should be set in BOTH:
1. GitHub labels (`1-SP`, `2-SP`, etc.) on the issue
2. GitHub Project's "Estimate" field (numeric value)

This dual approach provides visibility in both the issue list and the project board.

## Current Implementation Status

### Authentication & Account Management (US-1 to US-4)

**US-1: User Registration** ✅ **IMPLEMENTED**
- ✅ Endpoint: `POST /api/v1/tourists`
- ✅ Email validation and uniqueness check
- ✅ Password hashing with Argon2
- ❌ **Missing**: Password strength validation (8+ chars, special char, number)
- ❌ **Missing**: Optional name/lastname fields

**US-2: User Login** ✅ **IMPLEMENTED**
- ✅ Endpoint: `POST /api/v1/auth/token`
- ✅ Credential validation for both tourists and establishments
- ✅ JWT token generation with 24-hour expiration
- ✅ Proper error handling

**US-3: Keep Session Active** ❌ **NOT IMPLEMENTED**
- ❌ No "remember me" functionality
- ❌ No refresh token system
- ❌ No persistent session management
- ❌ Current approach: 24-hour token expiration (not user-configurable)

**US-4: Logout from Current Device** ❌ **NOT IMPLEMENTED**
- ❌ No logout endpoint
- ❌ No session invalidation mechanism
- ❌ No device-specific logout capability
- ❌ **MVP Solution**: Frontend token removal (acceptable for prototype)

### Search & Exploration (US-39 to US-41)

**US-39: Basic Activity List** ✅ **IMPLEMENTED**
- ✅ Endpoint: `GET /api/v1/activities/`
- ✅ Returns basic activity information (name, description, location, price)
- ✅ Proper error handling for no activities found

**US-40: Activity Details** ✅ **IMPLEMENTED**
- ✅ Endpoint: `GET /api/v1/activities/{activity_id}`
- ✅ Returns detailed activity information
- ✅ Individual activity selection functionality

**US-41: Activity Location** ✅ **IMPLEMENTED**
- ✅ Location information included in activity responses
- ✅ Address/ubicacion field in Activity model
- ✅ Location displayed in both list and detail views

### MVP Authentication Considerations

For the current MVP/prototype phase, the authentication system uses a simplified approach:

**Current Approach (MVP-Appropriate)**:
- Stateless JWT tokens with 24-hour expiration
- Frontend handles token storage and removal
- No server-side session management
- No device-specific logout (acceptable for demo)

**Future Production Considerations**:
- Implement refresh token system for US-3
- Add session management for proper US-4 implementation
- Add password strength validation for US-1
- Implement device-specific logout capabilities

## Important Notes

- The codebase uses async SQLAlchemy patterns throughout. Never mix sync and async session usage.
- When adding new models, always import them in `vibetrip_backend/models/__init__.py` so Alembic can detect them for migrations.
- API endpoints should follow the existing pattern: define in a module under `api/v1/`, then include the router in `api/v1/router.py`.
- All database operations should use proper error handling with rollback on exceptions (see auth.py for examples).
- JWT tokens contain the user ID in the `sub` claim as a string, not an integer.
- When implementing a user story, always create a backend-specific issue and reference the main user story issue number.
- **MVP Focus**: Current authentication is suitable for prototype/demo purposes. Production-ready authentication will require session management and refresh token implementation.
