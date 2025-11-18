# Migration Error Fix Guide

## Problem Summary

The production API at `rpletec.fun` is returning errors when creating reservations:

```
column "first_name" of relation "restaurant_reservation" does not exist
```

This error occurs because the database schema is missing columns that were added in recent migrations.

## Root Cause

The production database has **not been migrated** to the latest schema version. The application code expects columns (`first_name`, `last_name`, `email`, `phone`, `special_requests`) that don't exist in the production database tables.

## Solution

The fix requires running the pending database migrations on production. Migration `20251118000000` adds the missing columns and is **fully idempotent** (safe to run multiple times).

---

## Quick Fix (Production Deployment)

### Option 1: Automatic Deployment (Recommended)

If you're using Dokploy or another container orchestration system:

1. **Ensure latest code is on main branch:**
   ```bash
   git checkout main
   git pull origin main
   ```

2. **Verify migration is present:**
   ```bash
   ls -la alembic/versions/20251118000000_add_payment_and_booking_fields_to_reservations.py
   ```

3. **Trigger deployment:**
   - For Dokploy: Rebuild and redeploy the container
   - The `start.sh` script will automatically:
     - Merge any migration heads
     - Apply pending migrations (including `20251118000000`)
     - Start the application

### Option 2: Manual Migration (SSH Access Required)

If you have direct SSH access to the production server:

1. **SSH into production server:**
   ```bash
   ssh user@rpletec.fun
   ```

2. **Navigate to application directory:**
   ```bash
   cd /path/to/vibetrip-backend
   ```

3. **Pull latest code:**
   ```bash
   git pull origin main
   ```

4. **Run migrations:**
   ```bash
   # Using uv (if available)
   uv run alembic upgrade head

   # Or using docker-compose
   docker-compose exec vibetrip-backend alembic upgrade head
   ```

5. **Restart the application:**
   ```bash
   docker-compose restart vibetrip-backend
   ```

### Option 3: Database Schema Verification Script

Run the verification script to check what's missing and optionally fix it:

```bash
# Check only (no changes)
python scripts/verify_database_schema.py --verbose

# Check and fix
python scripts/verify_database_schema.py --fix
```

---

## What the Migration Does

Migration `20251118000000_add_payment_and_booking_fields_to_reservations.py` adds the following columns:

### To `restaurant_reservation` table:
- `first_name` VARCHAR(100) NOT NULL
- `last_name` VARCHAR(100) NOT NULL
- `email` VARCHAR(255) NOT NULL
- `phone` VARCHAR(50) NOT NULL
- `special_requests` TEXT NULL

### To `tour_reservation` table:
- `first_name` VARCHAR(100) NOT NULL
- `last_name` VARCHAR(100) NOT NULL
- `email` VARCHAR(255) NOT NULL
- `phone` VARCHAR(50) NOT NULL
- `special_requests` TEXT NULL

### Safety Features:
- ✅ **Idempotent**: Checks if columns exist before adding them
- ✅ **Safe for production**: Uses `server_default=''` for NOT NULL columns
- ✅ **No data loss**: Existing reservation records are preserved
- ✅ **Automatic retry**: Deployment script retries up to 3 times

---

## Verification

After running the migration, verify it succeeded:

### 1. Check Migration Status
```bash
alembic current
# Should show: 0a143cd3a972 (head)
```

### 2. Verify Columns Exist
```bash
# Using psql (PostgreSQL)
psql $DATABASE_URL -c "\d restaurant_reservation"

# Or using the verification script
python scripts/verify_database_schema.py --verbose
```

### 3. Test API Endpoint
```bash
curl -X 'POST' \
  'https://rpletec.fun/api/v1/restaurants/reservations' \
  -H 'accept: application/json' \
  -H 'Authorization: Bearer YOUR_TOKEN' \
  -H 'Content-Type: application/json' \
  -d '{
  "restaurant_id": 2,
  "reservation_date": "2025-12-17",
  "reservation_time": "14:00:00",
  "attendees": 12,
  "first_name": "Test",
  "last_name": "User",
  "email": "test@example.com",
  "phone": "1234567890"
}'
```

Expected: HTTP 200/201 with reservation details (not a database error)

---

## Migration History

The following migrations are involved:

1. `20251117035330_merge_three_heads.py` - Merged previous migration branches
2. **`20251118000000_add_payment_and_booking_fields_to_reservations.py`** - Adds missing columns ⭐
3. `dbaad42d5f23_fix_reviews_table_schema.py` - Fixes review table schema
4. `0a143cd3a972_auto_merge_2_heads_deployment.py` - Current head (merges 2 & 3)

---

## Troubleshooting

### Error: "Multiple migration heads"
This is automatically handled by `start.sh` and `scripts/auto_merge_migrations.py`.
If it persists:
```bash
alembic merge -m "merge_heads" head1_id head2_id
alembic upgrade head
```

### Error: "Column already exists"
The migration is idempotent and checks before adding columns. This error shouldn't occur,
but if it does, it's safe to ignore - the column is already there.

### Error: "Cannot connect to database"
Check your `DATABASE_URL` environment variable:
```bash
echo $DATABASE_URL
# Should be: postgresql+asyncpg://user:pass@host/dbname
```

### Error: "Permission denied"
Ensure the database user has ALTER TABLE permissions:
```sql
GRANT ALL PRIVILEGES ON DATABASE dbname TO username;
```

---

## Prevention

To avoid this issue in the future:

1. **Always run migrations before deploying code changes**
2. **Use CI/CD pipeline** to automatically apply migrations on deployment
3. **Test migrations locally** before pushing to production
4. **Monitor deployment logs** for migration success/failure

---

## Files Modified/Created

- ✅ `alembic/versions/20251118000000_add_payment_and_booking_fields_to_reservations.py` (enhanced with logging)
- ✅ `scripts/verify_database_schema.py` (new - database schema verification tool)
- ✅ `MIGRATION_ERROR_FIX.md` (this document)

---

## Contact

If you encounter issues not covered in this guide:
1. Check deployment logs: `docker-compose logs vibetrip-backend`
2. Run schema verification: `python scripts/verify_database_schema.py --verbose`
3. Review migration history: `alembic history`

---

**Last Updated:** 2025-11-18
**Migration Version:** 0a143cd3a972 (head)
**Status:** Ready for production deployment
