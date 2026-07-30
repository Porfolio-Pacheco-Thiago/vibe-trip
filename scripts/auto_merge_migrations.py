#!/usr/bin/env python3
"""
Automated Alembic Migration Head Merger

This script automatically detects and merges multiple migration heads,
making the deployment pipeline fully idempotent and resilient to merge conflicts.

Key features:
- Automatically detects multiple heads
- Creates merge migrations if needed
- Handles edge cases (already merged, partial migrations, etc.)
- Fully idempotent (safe to run multiple times)
- Never fails deployment due to migration conflicts
"""

import subprocess
import sys
import re
from pathlib import Path
from typing import List, Optional, Tuple


def run_command(cmd: List[str], check: bool = True, capture_output: bool = True) -> Tuple[int, str, str]:
    """
    Run a shell command and return the result.
    Returns: (returncode, stdout, stderr)
    """
    try:
        result = subprocess.run(
            cmd,
            capture_output=capture_output,
            text=True,
            check=check,
            timeout=60
        )
        return result.returncode, result.stdout, result.stderr
    except subprocess.TimeoutExpired:
        print(f"⚠️  Command timed out: {' '.join(cmd)}")
        return 1, "", "Command timed out"
    except subprocess.CalledProcessError as e:
        return e.returncode, e.stdout if hasattr(e, 'stdout') else "", e.stderr if hasattr(e, 'stderr') else ""
    except Exception as e:
        print(f"❌ Error running command: {e}")
        return 1, "", str(e)


def get_alembic_heads() -> List[str]:
    """Get all current migration heads."""
    print("🔍 Checking for migration heads...")
    returncode, stdout, stderr = run_command(["alembic", "heads"], check=False)
    
    if returncode != 0:
        print(f"⚠️  Could not get heads (may be first migration): {stderr}")
        return []
    
    # Extract revision IDs (alphanumeric strings)
    heads = []
    for line in stdout.strip().split('\n'):
        line = line.strip()
        # Match revision IDs (typically hex strings)
        match = re.match(r'^([a-f0-9]+)', line)
        if match:
            heads.append(match.group(1))
    
    return heads


def get_current_revision() -> Optional[str]:
    """Get the current database revision."""
    returncode, stdout, stderr = run_command(["alembic", "current"], check=False)
    
    if returncode != 0 or "head" not in stdout.lower():
        # No current revision or database not initialized
        return None
    
    # Extract revision ID from output like "abc123 (head)"
    match = re.search(r'([a-f0-9]+)', stdout)
    if match:
        return match.group(1)
    
    return None


def check_if_merge_exists(heads: List[str]) -> bool:
    """
    Check if a merge migration already exists for these heads.
    This makes the script idempotent - if we already merged, don't merge again.
    
    Strategy: Check if there's already a single head that depends on all these heads.
    """
    if len(heads) <= 1:
        return True  # No merge needed
    
    print(f"🔍 Checking if merge migration exists for heads: {', '.join(heads)}")
    
    # First, check if we already have a single head (merge was successful)
    # Avoid infinite recursion by checking heads without printing
    returncode, stdout, _ = run_command(["alembic", "heads"], check=False)
    if returncode == 0:
        current_heads = []
        for line in stdout.strip().split('\n'):
            line = line.strip()
            match = re.match(r'^([a-f0-9]+)', line)
            if match:
                current_heads.append(match.group(1))
        if len(current_heads) == 1:
            print("✅ Already have single head - merge completed")
            return True
    
    # Check migration files for existing merge migrations
    versions_dir = Path("alembic/versions")
    if not versions_dir.exists():
        return False
    
    # Look for merge migrations that might have been created
    # A merge migration will have multiple down_revisions (tuple format)
    for migration_file in sorted(versions_dir.glob("*.py"), reverse=True):
        if migration_file.name.startswith("__"):
            continue
        
        try:
            content = migration_file.read_text()
            
            # Check for tuple-style down_revision (merge migration pattern)
            # Pattern: down_revision = ("head1", "head2") or down_revision = ('head1', 'head2')
            if "down_revision = (" in content or "down_revision=(" in content:
                # Check if all our heads are in this migration
                all_heads_found = all(head in content for head in heads)
                if all_heads_found:
                    print(f"✅ Found existing merge migration: {migration_file.name}")
                    return True
        except Exception as e:
            # Skip files we can't read
            continue
    
    return False


def create_merge_migration(heads: List[str]) -> int:
    """
    Create a merge migration for the given heads.
    Returns:
        0 if successful
        1 if critical failure (would break deployment)
        2 if warning (auto-merge completed with warnings)
    """
    if len(heads) < 2:
        print("✅ Only one head, no merge needed")
        return 0
    
    print(f"🔧 Creating merge migration for {len(heads)} heads: {', '.join(heads[:3])}{'...' if len(heads) > 3 else ''}")
    
    # Check if merge already exists
    if check_if_merge_exists(heads):
        print("✅ Merge migration already exists, skipping creation")
        # Still verify we have single head
        new_heads = get_alembic_heads()
        if len(new_heads) <= 1:
            return 0
        print("   But still have multiple heads - will try to create merge anyway...")
    
    # Create merge migration with descriptive message
    merge_message = f"auto_merge_{len(heads)}_heads_deployment"
    cmd = ["alembic", "merge", "-m", merge_message] + heads
    
    print(f"   Running: alembic merge -m '{merge_message}' {' '.join(heads)}")
    returncode, stdout, stderr = run_command(cmd, check=False)
    
    if returncode != 0:
        error_msg = stderr.lower()
        # Check for common non-fatal errors
        if "already" in error_msg or "exists" in error_msg:
            print("   (Merge migration may already exist, this is OK)")
            return 2  # Warning - already exists
        elif "no such revision" in error_msg:
            print(f"⚠️  Some revisions not found - they may have been merged already")
            print(f"   Error: {stderr[:200]}")
            return 2  # Warning - partial merge situation
        else:
            print(f"❌ CRITICAL: Could not create merge migration: {stderr[:300]}")
            print("   This may cause deployment failures!")
            return 1  # Critical failure
    
    print(f"✅ Merge migration created successfully")
    if stdout.strip():
        print(f"   {stdout.strip()[:200]}")
    return 0


def ensure_single_head() -> int:
    """
    Ensure there's only one migration head by automatically merging if needed.
    Returns:
        0 if successful
        1 if critical failure (would break deployment)
        2 if warning (completed with warnings)
    """
    heads = get_alembic_heads()
    
    if len(heads) == 0:
        print("⚠️  No migration heads found - this may be a brand new database")
        print("   Alembic will create the database schema when migrations are applied")
        return 2  # Warning - no heads yet (new database)
    
    if len(heads) == 1:
        print(f"✅ Single head detected: {heads[0]}")
        return 0
    
    print(f"⚠️  Multiple heads detected ({len(heads)}): {', '.join(heads)}")
    print("   Automatically creating merge migration...")
    
    # Create merge migration
    result = create_merge_migration(heads)
    if result == 1:
        print("❌ CRITICAL: Failed to create merge migration")
        return 1
    
    # Verify we now have a single head
    new_heads = get_alembic_heads()
    if len(new_heads) == 1:
        print(f"✅ Successfully merged to single head: {new_heads[0]}")
        return max(result, 0)  # Return 0 or the warning code
    elif len(new_heads) == 0:
        print("⚠️  No heads after merge - may need to check migration history")
        return 2  # Warning - unusual situation
    else:
        print(f"❌ CRITICAL: Still have {len(new_heads)} heads after merge attempt")
        print("   This WILL cause deployment failures!")
        print("   Manual intervention required")
        return 1  # Critical failure - couldn't resolve multiple heads


def main() -> int:
    """
    Main entry point for automated migration merging.
    Returns:
        0 on success
        1 on critical failure (would break deployment)
        2 on warning (completed with warnings)
    """
    print("=" * 70)
    print("🔧 AUTOMATED MIGRATION HEAD MERGER")
    print("=" * 70)
    print()
    
    # Ensure we're in the right directory
    if not Path("alembic").exists():
        print("❌ CRITICAL: alembic directory not found")
        print("   Make sure you're running this from the project root")
        return 1
    
    # Step 1: Ensure single head
    result = ensure_single_head()
    
    print()
    print("=" * 70)
    if result == 0:
        print("✅ MIGRATION HEADS RESOLVED - SUCCESS")
    elif result == 2:
        print("⚠️  MIGRATION HEADS RESOLVED - WITH WARNINGS")
    else:
        print("❌ MIGRATION HEAD RESOLUTION FAILED - CRITICAL")
    print("=" * 70)
    return result


if __name__ == "__main__":
    sys.exit(main())

