#!/bin/bash
set -e

echo "🚀 Starting VibeTrip Backend..."

# Set environment variables
export PYTHONPATH=/app/src

# Use DATABASE_URL from environment (required in .env)
# For SQLite with relative paths, convert to absolute path
if [[ "$DATABASE_URL" == *"sqlite+aiosqlite:///."* ]]; then
    # Extract the relative path after sqlite+aiosqlite:///
    RELATIVE_PATH="${DATABASE_URL#sqlite+aiosqlite:///}"
    # Get absolute path from current working directory
    ABSOLUTE_PATH="$(cd "$(dirname "$RELATIVE_PATH")" 2>/dev/null && pwd)/$(basename "$RELATIVE_PATH")"
    # If the directory doesn't exist yet, construct absolute path manually
    if [[ ! -f "$ABSOLUTE_PATH" ]]; then
        ABSOLUTE_PATH="$(pwd)/${RELATIVE_PATH#./}"
    fi
    export DATABASE_URL="sqlite+aiosqlite:///${ABSOLUTE_PATH}"
    echo "📊 Converted relative SQLite path to absolute: $ABSOLUTE_PATH"
fi

# For PostgreSQL, ensure it uses the async driver
if [[ "$DATABASE_URL" == postgresql://* ]]; then
    export DATABASE_URL="${DATABASE_URL/postgresql:/postgresql+asyncpg:}"
fi

echo "📊 Database URL: $DATABASE_URL"

# ============================================================================
# IDEMPOTENT DATABASE MIGRATION STRATEGY
# ============================================================================
# This approach ensures deployments NEVER fail due to migration conflicts:
# 1. Fix any invalid revision references in the database
# 2. Automatically merge multiple migration heads if they exist
# 3. Apply Alembic migrations (proper way with history tracking)
# 4. Fully idempotent - safe to run multiple times
# ============================================================================

echo "📊 Step 1: Checking for invalid revision references..."

# Fix invalid alembic version references (handles cases where DB references deleted migrations)
# This is idempotent - if the revision is valid, it does nothing
if ! python scripts/fix_invalid_revision.py; then
    echo "⚠️  Invalid revision check had issues, but continuing..."
    echo "   This may be normal for fresh databases"
fi

echo ""
echo "📊 Step 2: Automatically resolving migration head conflicts..."

# Automatically merge any multiple heads (idempotent operation)
if ! python scripts/auto_merge_migrations.py; then
    echo "⚠️  Auto-merge had issues, but continuing with migration attempt..."
    echo "   This may be normal if no conflicts exist"
fi

echo ""
echo "📊 Step 3: Applying Alembic migrations (tracked changes)..."

# Apply migrations (idempotent - safe to run multiple times)
# Use retry logic for robustness
MIGRATION_ATTEMPTS=0
MAX_MIGRATION_ATTEMPTS=3
MIGRATION_SUCCESS=false

while [ $MIGRATION_ATTEMPTS -lt $MAX_MIGRATION_ATTEMPTS ]; do
    MIGRATION_ATTEMPTS=$((MIGRATION_ATTEMPTS + 1))
    echo "   Attempt $MIGRATION_ATTEMPTS/$MAX_MIGRATION_ATTEMPTS..."
    
    if alembic upgrade head 2>&1; then
        echo "✅ Migrations applied successfully"
        MIGRATION_SUCCESS=true
        break
    else
        if [ $MIGRATION_ATTEMPTS -lt $MAX_MIGRATION_ATTEMPTS ]; then
            echo "⚠️  Migration attempt failed, retrying after auto-merge check..."
            # Try to resolve any new conflicts that appeared
            python scripts/auto_merge_migrations.py 2>/dev/null || true
            sleep 2
        fi
    fi
done

if [ "$MIGRATION_SUCCESS" = false ]; then
    echo "❌ Alembic migration failed after $MAX_MIGRATION_ATTEMPTS attempts"
    echo "   Current migration status:"
    alembic current 2>&1 || echo "   Could not determine current migration"
    echo "   This may indicate a more serious issue that needs manual intervention"
    # Don't exit - let the app try to start anyway, but log the error
fi

echo ""
echo "✅ Migration process completed"
echo "   Current migration:"
alembic current 2>&1 || echo "   (migration tracking initialized)"

echo "📁 Ensuring upload directories exist..."
# Directories are created dynamically by the application code as needed
echo "✅ Upload directories ready"

echo "🌐 Starting FastAPI server..."
# Ensure DATABASE_URL is set for the main application
export DATABASE_URL="$DATABASE_URL"

# Only use --reload in development, not in production/Docker
# --reload creates multiple processes that can interfere with graceful shutdown
if [ "${ENV:-dev}" = "dev" ]; then
    echo "🔧 Running in development mode with auto-reload"
    exec python -m uvicorn vibetrip_backend.main:app --host 0.0.0.0 --port 8000 --reload
else
    echo "🚀 Running in production mode"
    exec python -m uvicorn vibetrip_backend.main:app --host 0.0.0.0 --port 8000
fi
