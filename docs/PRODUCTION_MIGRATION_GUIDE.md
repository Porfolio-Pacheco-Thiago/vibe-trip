# Production Migration Deployment Guide

This guide explains how to safely deploy database migrations to production.

## Quick Reference

```bash
# Option 1: Let Docker handle it (recommended)
docker-compose down
docker-compose up -d
# Migrations run automatically via start.sh

# Option 2: Manual migration
alembic upgrade head

# Option 3: Verify schema
python scripts/verify_database_schema.py --verbose
python scripts/verify_database_schema.py --fix  # to apply fixes
```

## Current Issue: Missing Reservation Columns

**Error:** `column "first_name" of relation "restaurant_reservation" does not exist`

**Solution:** Run migration `20251118000000` which adds the missing columns.

### Recommended Fix

The easiest fix is to redeploy the application container, which will automatically run migrations:

```bash
# Using Dokploy
# Just trigger a rebuild in the Dokploy dashboard

# Using docker-compose
docker-compose down
docker-compose pull
docker-compose up -d

# Check logs to verify migration ran
docker-compose logs vibetrip-backend | grep -i migration
```

---

## Detailed Migration Process

### Pre-Migration Checks

1. **Check current migration status:**
   ```bash
   alembic current
   ```

2. **Check for pending migrations:**
   ```bash
   alembic heads
   # Should show a single head
   ```

3. **Backup database (IMPORTANT):**
   ```bash
   # For PostgreSQL
   pg_dump $DATABASE_URL > backup_$(date +%Y%m%d_%H%M%S).sql

   # Or using docker-compose
   docker-compose exec db pg_dump -U username dbname > backup.sql
   ```

### Running Migrations

#### Method 1: Automatic (via start.sh)

This is the recommended method. The `start.sh` script automatically:
- Merges multiple migration heads if needed
- Applies all pending migrations
- Retries up to 3 times on failure
- Logs all actions

```bash
# Restart the application container
docker-compose restart vibetrip-backend

# Or redeploy
docker-compose down && docker-compose up -d
```

Watch the logs:
```bash
docker-compose logs -f vibetrip-backend
```

Look for:
```
🚀 Starting VibeTrip Backend...
📊 Step 1: Automatically resolving migration head conflicts...
✅ Single head detected
📊 Step 2: Applying Alembic migrations...
✅ Migrations applied successfully
```

#### Method 2: Manual (via alembic)

If you need to run migrations manually:

```bash
# SSH into production server or access container
docker-compose exec vibetrip-backend bash

# Run migrations
alembic upgrade head
```

With retry logic (suggested):
```bash
#!/bin/bash
MAX_RETRIES=3
ATTEMPT=0

while [ $ATTEMPT -lt $MAX_RETRIES ]; do
    ATTEMPT=$((ATTEMPT + 1))
    echo "Attempt $ATTEMPT/$MAX_RETRIES..."

    if alembic upgrade head 2>&1; then
        echo "✅ Success!"
        break
    else
        if [ $ATTEMPT -lt $MAX_RETRIES ]; then
            echo "⚠️ Retrying..."
            python scripts/auto_merge_migrations.py 2>/dev/null || true
            sleep 2
        fi
    fi
done
```

#### Method 3: Schema Verification Tool

Use the verification script to check and fix schema issues:

```bash
# Check only
python scripts/verify_database_schema.py --verbose

# Check and fix
python scripts/verify_database_schema.py --fix
```

This script will:
- Compare database schema to SQLAlchemy models
- Report any missing tables or columns
- Optionally add missing columns with safe defaults

---

## Post-Migration Verification

### 1. Check Migration Status

```bash
alembic current
# Expected: 0a143cd3a972 (head)
```

### 2. Verify Database Schema

```bash
# Using psql
psql $DATABASE_URL -c "\d restaurant_reservation"

# Should show columns:
# - first_name
# - last_name
# - email
# - phone
# - special_requests
```

### 3. Test API Endpoints

```bash
curl -X 'POST' \
  'https://rpletec.fun/api/v1/restaurants/reservations' \
  -H 'Authorization: Bearer YOUR_TOKEN' \
  -H 'Content-Type: application/json' \
  -d '{
  "restaurant_id": 2,
  "reservation_date": "2025-12-17",
  "reservation_time": "14:00:00",
  "attendees": 2,
  "first_name": "Test",
  "last_name": "User",
  "email": "test@example.com",
  "phone": "1234567890"
}'
```

Expected: HTTP 200/201 (not a database error)

### 4. Monitor Application Logs

```bash
# Real-time logs
docker-compose logs -f vibetrip-backend

# Filter for errors
docker-compose logs vibetrip-backend | grep -i error

# Check last 100 lines
docker-compose logs --tail=100 vibetrip-backend
```

---

## Troubleshooting

### Multiple Migration Heads

**Symptom:** `Multiple head revisions are present`

**Solution:**
```bash
# Auto-merge script handles this
python scripts/auto_merge_migrations.py

# Or manually
alembic heads  # Get head IDs
alembic merge -m "merge_heads" <head1> <head2>
alembic upgrade head
```

### Column Already Exists

**Symptom:** `column "first_name" already exists`

**Explanation:** Migration `20251118000000` is idempotent - it checks before adding columns. If you see this error, it means the column was added manually.

**Solution:** The migration will skip columns that already exist. This is safe.

### Permission Denied

**Symptom:** `permission denied` or `must be owner of table`

**Solution:**
```sql
-- Grant necessary permissions
GRANT ALL PRIVILEGES ON DATABASE dbname TO username;
GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA public TO username;
```

### Connection Refused / Timeout

**Symptom:** Cannot connect to database

**Solution:**
```bash
# Check DATABASE_URL
echo $DATABASE_URL

# Verify database is running
docker-compose ps

# Check network connectivity
ping database_host

# Verify credentials
psql $DATABASE_URL -c "SELECT 1"
```

---

## Rollback Procedure

If migration fails and you need to rollback:

### 1. Identify Target Revision

```bash
# Show migration history
alembic history

# Show current revision
alembic current
```

### 2. Downgrade

```bash
# Rollback one migration
alembic downgrade -1

# Rollback to specific revision
alembic downgrade <revision_id>

# Rollback all migrations (DANGEROUS)
alembic downgrade base
```

### 3. Restore from Backup

If migration caused data corruption:

```bash
# Stop application
docker-compose stop vibetrip-backend

# Restore database
psql $DATABASE_URL < backup.sql

# Or using docker-compose
docker-compose exec -T db psql -U username dbname < backup.sql

# Restart application
docker-compose start vibetrip-backend
```

---

## Migration Best Practices

### 1. Always Backup Before Migrating

```bash
# Automated backup script
pg_dump $DATABASE_URL > backups/$(date +%Y%m%d_%H%M%S).sql
```

### 2. Test Migrations Locally First

```bash
# Create a copy of production database locally
pg_dump $PROD_DATABASE_URL | psql $LOCAL_DATABASE_URL

# Test migration
alembic upgrade head

# Verify
python scripts/verify_database_schema.py --verbose
```

### 3. Use Idempotent Migrations

All migrations should check before modifying:
```python
def upgrade():
    inspector = inspect(op.get_bind())

    if 'table_name' in inspector.get_table_names():
        columns = [col['name'] for col in inspector.get_columns('table_name')]

        if 'column_name' not in columns:
            op.add_column('table_name', sa.Column('column_name', ...))
```

### 4. Monitor Deployment Logs

Always watch logs during deployment:
```bash
docker-compose logs -f vibetrip-backend
```

### 5. Have a Rollback Plan

Know how to rollback before you deploy:
- Identify the previous revision
- Test downgrade locally
- Keep database backups

---

## Migration Schedule Recommendations

### Development
- Run migrations automatically on every deploy
- Use SQLite for development (faster)

### Staging
- Run migrations before code deployment
- Test with production-like data
- Verify schema matches production

### Production
- Schedule migrations during low-traffic periods
- Monitor for 30 minutes after deployment
- Keep database backups
- Have rollback plan ready

---

## Automated Deployment Pipeline

The application uses an automated migration pipeline:

1. **start.sh** runs on container startup
2. **scripts/auto_merge_migrations.py** resolves conflicts
3. **alembic upgrade head** applies migrations (with retry logic)
4. **FastAPI application** starts

This pipeline:
- ✅ Never fails due to migration conflicts
- ✅ Automatically merges multiple heads
- ✅ Retries up to 3 times on failure
- ✅ Safe to run multiple times (idempotent)

See `DEPLOYMENT_MIGRATION_GUIDE.md` for details.

---

## Support

If migrations fail:

1. Check application logs
2. Run schema verification tool
3. Review migration files
4. Check database permissions
5. Verify DATABASE_URL is correct

For persistent issues:
- Review `MIGRATION_ERROR_FIX.md`
- Check `DEPLOYMENT_MIGRATION_GUIDE.md`
- Examine migration history: `alembic history`

---

**Last Updated:** 2025-11-18
