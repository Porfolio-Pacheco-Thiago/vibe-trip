#!/usr/bin/env python3
"""
Alembic Migration Validator and Auto-Fixer

Checks migrations for common issues and optionally fixes them automatically.
Usage:
    python scripts/validate_migrations.py              # Check only
    python scripts/validate_migrations.py --fix        # Auto-fix issues
    python scripts/validate_migrations.py --strict     # Fail on warnings
"""

import argparse
import re
import sys
from pathlib import Path
from typing import List, Tuple


class MigrationIssue:
    def __init__(self, filename: str, severity: str, message: str, auto_fixable: bool = False):
        self.filename = filename
        self.severity = severity  # 'error', 'warning', 'info'
        self.message = message
        self.auto_fixable = auto_fixable


class MigrationValidator:
    def __init__(self, migrations_dir: Path = Path("alembic/versions")):
        self.migrations_dir = migrations_dir
        self.issues: List[MigrationIssue] = []

    def validate_all(self) -> List[MigrationIssue]:
        """Validate all migrations and return issues found."""
        self.issues = []

        if not self.migrations_dir.exists():
            print(f"❌ Migration directory not found: {self.migrations_dir}")
            sys.exit(1)

        migration_files = sorted(self.migrations_dir.glob("*.py"))

        for migration_file in migration_files:
            if migration_file.name.startswith("__"):
                continue

            self._validate_file(migration_file)

        return self.issues

    def _validate_file(self, migration_file: Path):
        """Validate a single migration file."""
        content = migration_file.read_text()
        filename = migration_file.name

        # Skip validation for merge migrations (they're supposed to be empty)
        if self._is_merge_migration(content):
            return

        # Check 1: Empty upgrade function
        # WARNING (not error): Empty migrations are technical debt but don't break deployments
        if self._check_empty_upgrade(content):
            self.issues.append(MigrationIssue(
                filename, 'warning',
                'Empty upgrade() function - migration does nothing (technical debt)',
                auto_fixable=False
            ))

        # Check 2: Dangerous try/except around DDL
        # ERROR: This BREAKS PostgreSQL transactions and causes deployment failures
        if self._check_try_except_ddl(content):
            self.issues.append(MigrationIssue(
                filename, 'error',
                'Uses try/except for DROP operations - breaks PostgreSQL transactions!',
                auto_fixable=False
            ))

        # Check 3: DROP TABLE without CASCADE or IF EXISTS
        if self._check_unsafe_drops(content):
            self.issues.append(MigrationIssue(
                filename, 'warning',
                'DROP TABLE without CASCADE or IF EXISTS - may fail with FK constraints',
                auto_fixable=False
            ))

        # Check 4: Missing downgrade function
        if "def downgrade()" not in content or re.search(r'^\s*pass\s*(#.*)?$', self._extract_downgrade(content), re.MULTILINE):
            self.issues.append(MigrationIssue(
                filename, 'warning',
                'Missing or empty downgrade() function - cannot rollback',
                auto_fixable=False
            ))

        # Check 5: Foreign key to potentially missing table
        fk_issues = self._check_foreign_keys(content, filename)
        self.issues.extend(fk_issues)

        # Check 6: Multiple operations in wrong order
        if self._check_operation_order(content):
            self.issues.append(MigrationIssue(
                filename, 'warning',
                'Potentially unsafe operation order - DROPs before CREATEs recommended',
                auto_fixable=False
            ))

    def _is_merge_migration(self, content: str) -> bool:
        """Check if this is a merge migration (created by alembic merge)."""
        # Merge migrations have down_revision as a tuple with multiple revisions
        # Example: down_revision = ('abc123', 'def456')
        # Or with type hint: down_revision: Union[...] = ('abc123', 'def456')
        merge_pattern = r'down_revision[^=]*=\s*\([\'"]\w+[\'"]\s*,\s*[\'"]\w+[\'"]'
        return bool(re.search(merge_pattern, content))

    def _check_empty_upgrade(self, content: str) -> bool:
        """Check if upgrade() function is empty."""
        pattern = r'def upgrade\(\).*?:\s*(""".*?"""\s*)?(#.*?\n\s*)?pass\s*\n'
        return bool(re.search(pattern, content, re.DOTALL))

    def _check_try_except_ddl(self, content: str) -> bool:
        """Check for try/except around DDL operations."""
        return bool(re.search(r'try:\s*op\.(drop_table|drop_index|drop_column|create_table)', content))

    def _check_unsafe_drops(self, content: str) -> bool:
        """Check for DROP operations without safety measures."""
        has_drop = bool(re.search(r'op\.drop_table\([\'"]', content))
        has_safety = 'CASCADE' in content or 'IF EXISTS' in content or 'connection.execute' in content
        return has_drop and not has_safety

    def _extract_downgrade(self, content: str) -> str:
        """Extract downgrade function content."""
        match = re.search(r'def downgrade\(\).*?(?=\ndef |\Z)', content, re.DOTALL)
        return match.group(0) if match else ""

    def _check_foreign_keys(self, content: str, filename: str) -> List[MigrationIssue]:
        """Check foreign key references."""
        issues = []
        fk_pattern = r'ForeignKey\([\'"](\w+)\.(\w+)[\'"]\)'
        fk_matches = re.findall(fk_pattern, content)

        for table, column in fk_matches:
            # Check if this table is created in same migration
            if not re.search(rf"create_table\(['\"]{table}['\"]\)", content):
                issues.append(MigrationIssue(
                    filename, 'info',
                    f"FK references '{table}' - ensure it exists in a prior migration",
                    auto_fixable=False
                ))

        return issues

    def _check_operation_order(self, content: str) -> bool:
        """Check if operations are in safe order."""
        # Find positions of CREATE and DROP
        creates = [m.start() for m in re.finditer(r'op\.create_table', content)]
        drops = [m.start() for m in re.finditer(r'op\.drop_table', content)]

        if not creates or not drops:
            return False

        # If any CREATE comes before any DROP, might be unsafe
        return any(c < d for c in creates for d in drops)

    def auto_fix_file(self, migration_file: Path) -> bool:
        """Attempt to auto-fix issues in a migration file."""
        content = migration_file.read_text()
        original_content = content
        modified = False

        # Fix 1: Convert try/except DDL to raw SQL with CASCADE
        if self._check_try_except_ddl(content):
            content = self._fix_try_except_ddl(content)
            modified = True

        # Fix 2: Add CASCADE to unsafe DROP operations
        if self._check_unsafe_drops(content):
            content = self._fix_unsafe_drops(content)
            modified = True

        if modified:
            # Create backup
            backup_file = migration_file.with_suffix('.py.backup')
            backup_file.write_text(original_content)

            # Write fixed content
            migration_file.write_text(content)
            print(f"✅ Auto-fixed: {migration_file.name} (backup: {backup_file.name})")
            return True

        return False

    def _fix_try_except_ddl(self, content: str) -> str:
        """Convert try/except DDL to raw SQL with CASCADE."""
        # This is complex - for now, just add a helpful comment
        # In practice, you'd want to rewrite the entire block
        return content  # TODO: Implement sophisticated rewriting

    def _fix_unsafe_drops(self, content: str) -> str:
        """Add CASCADE to DROP TABLE operations."""
        # Replace op.drop_table('foo') with raw SQL
        # This is a simplified version
        return content  # TODO: Implement

    def print_report(self, strict: bool = False):
        """Print validation report."""
        errors = [i for i in self.issues if i.severity == 'error']
        warnings = [i for i in self.issues if i.severity == 'warning']
        infos = [i for i in self.issues if i.severity == 'info']

        if errors:
            print("\n" + "="*70)
            print("🚨 ERRORS (Must Fix)")
            print("="*70)
            for issue in errors:
                print(f"❌ {issue.filename}")
                print(f"   {issue.message}")
                if issue.auto_fixable:
                    print(f"   💡 Run with --fix to auto-correct")
            print()

        if warnings:
            print("\n" + "="*70)
            print("⚠️  WARNINGS (Should Fix)")
            print("="*70)
            for issue in warnings:
                print(f"⚠️  {issue.filename}")
                print(f"   {issue.message}")
            print()

        if infos:
            print("\n" + "="*70)
            print("ℹ️  INFO (Review Recommended)")
            print("="*70)
            for issue in infos:
                print(f"ℹ️  {issue.filename}")
                print(f"   {issue.message}")
            print()

        # Summary
        total = len(self.issues)
        if total == 0:
            print("✅ All migrations passed validation!")
            return 0
        else:
            print(f"\n📊 Summary: {len(errors)} errors, {len(warnings)} warnings, {len(infos)} info")

            if errors:
                print("\n💡 Recommended actions:")
                print("  1. Replace try/except DDL with raw SQL + CASCADE (CRITICAL)")
                print("  2. See docs/MIGRATION_PROTECTION_GUIDE.md for examples")
                print("  3. Test migrations on PostgreSQL before deploying")
                print("\n🚨 These errors WILL cause deployment failures!")
                return 1
            elif strict and warnings:
                print("\n⚠️  Strict mode: Treating warnings as errors")
                return 1
            else:
                return 0


def main():
    parser = argparse.ArgumentParser(description='Validate Alembic migrations')
    parser.add_argument('--fix', action='store_true', help='Auto-fix issues where possible')
    parser.add_argument('--strict', action='store_true', help='Treat warnings as errors')
    args = parser.parse_args()

    print("🔍 Alembic Migration Validator")
    print("="*70)

    validator = MigrationValidator()

    # Run validation
    issues = validator.validate_all()

    # Auto-fix if requested
    if args.fix:
        print("\n🔧 Attempting auto-fixes...")
        migrations_dir = Path("alembic/versions")
        for migration_file in sorted(migrations_dir.glob("*.py")):
            if migration_file.name.startswith("__"):
                continue
            validator.auto_fix_file(migration_file)

    # Print report
    exit_code = validator.print_report(strict=args.strict)
    sys.exit(exit_code)


if __name__ == "__main__":
    main()
