#!/usr/bin/env python3
"""
Fix Invalid Alembic Revision References

This script directly updates the alembic_version table in the database
to fix cases where the database references a migration revision that
doesn't exist in the codebase.
"""

import sys
import re
import asyncio
import os
import subprocess
from pathlib import Path
from typing import List

# Add src to path
script_dir = Path(__file__).parent
project_root = script_dir.parent
sys.path.insert(0, str(project_root / "src"))

# Change to project root
os.chdir(project_root)

from sqlalchemy import text
from vibetrip_backend.db.session import SessionLocal
from vibetrip_backend.core.config import settings


async def fix_invalid_revision() -> int:
    """Fix invalid revision reference in database by directly updating the table."""
    print("🔍 Checking for invalid revision references...")

    # First, check if the database has an alembic_version table and what revision it has
    async with SessionLocal() as session:
        try:
            # Check current value in database
            result = await session.execute(text("SELECT version_num FROM alembic_version"))
            current_version = result.scalar_one_or_none()

            if not current_version:
                print("ℹ️  No alembic version in database yet (fresh database)")
                return 0  # Not an error, just a new database

            print(f"📍 Current database version: {current_version}")

        except Exception as e:
            # Table might not exist yet
            if "does not exist" in str(e).lower() or "no such table" in str(e).lower():
                print("ℹ️  alembic_version table does not exist yet (fresh database)")
                return 0
            print(f"⚠️  Could not check database version: {e}")
            # Continue anyway to try to get heads

    # Get the head using alembic command
    try:
        result = subprocess.run(
            ["alembic", "heads"],
            capture_output=True,
            text=True,
            timeout=30,
            cwd=project_root
        )
        if result.returncode != 0:
            print(f"⚠️  Could not get heads from alembic: {result.stderr[:200]}")
            # This might happen if there's a version mismatch, but we'll try to fix it

        # Extract head revisions
        heads = []
        if result.returncode == 0:
            for line in result.stdout.strip().split('\n'):
                line = line.strip()
                match = re.match(r'^([a-f0-9]+)', line)
                if match:
                    heads.append(match.group(1))

        if not heads:
            print("⚠️  No heads found via alembic, trying to find latest migration file...")
            # Fallback: look for the latest migration file
            versions_dir = project_root / "alembic" / "versions"
            if versions_dir.exists():
                migration_files = sorted(versions_dir.glob("*.py"), reverse=True)
                for migration_file in migration_files:
                    if migration_file.name.startswith("__"):
                        continue
                    # Extract revision from filename (format: REVISION_description.py)
                    match = re.match(r'^([a-f0-9]+)_', migration_file.name)
                    if match:
                        heads.append(match.group(1))
                        print(f"📌 Found migration from file: {match.group(1)}")
                        break

        if not heads:
            print("❌ Could not find any migration revisions")
            return 1

        # If multiple heads, use the first one (they should be merged first)
        target_revision = heads[0]
        if len(heads) > 1:
            print(f"⚠️  Multiple heads found: {heads}")
            print(f"   Using first head: {target_revision}")
            print(f"   Note: auto_merge_migrations.py will handle this")
        else:
            print(f"✅ Found valid head revision: {target_revision}")

    except Exception as e:
        print(f"❌ Could not determine target revision: {e}")
        return 1
    
    # Check if current version is valid by trying to find it in migrations
    async with SessionLocal() as session:
        try:
            # Check current value
            result = await session.execute(text("SELECT version_num FROM alembic_version"))
            current_version = result.scalar_one_or_none()

            if not current_version:
                print("ℹ️  No version in alembic_version table - database is fresh")
                return 0

            print(f"📍 Current database version: {current_version}")

            # Check if this revision exists in our migration files
            versions_dir = project_root / "alembic" / "versions"
            version_exists = False
            if versions_dir.exists():
                for migration_file in versions_dir.glob("*.py"):
                    if migration_file.name.startswith("__"):
                        continue
                    if migration_file.name.startswith(current_version):
                        version_exists = True
                        print(f"✅ Current version {current_version} is valid - no fix needed")
                        return 0

            if not version_exists:
                print(f"⚠️  Current version {current_version} does NOT exist in migration files!")
                print(f"   This happens when migration files are deleted without updating the database")
                print(f"🛠️  Updating to valid head: {target_revision}")

                # Update to target revision
                await session.execute(
                    text("UPDATE alembic_version SET version_num = :version"),
                    {"version": target_revision}
                )
                await session.commit()

                print(f"✅ Successfully updated database revision from {current_version} to {target_revision}")
                print(f"   NOTE: This updates the version pointer ONLY.")
                print(f"   If the missing migration created tables, you may need to run migrations manually.")
                return 0
            else:
                print(f"✅ Database version is valid - no changes needed")
                return 0

        except Exception as e:
            await session.rollback()
            print(f"❌ Failed to check/update database: {e}")
            import traceback
            traceback.print_exc()
            return 1


if __name__ == "__main__":
    sys.exit(asyncio.run(fix_invalid_revision()))
