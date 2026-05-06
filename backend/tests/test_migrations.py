"""Tests for Alembic migration integrity.

Validates that the migration revision chain is linear and consistent
(no duplicate IDs, no multiple heads, proper parent links).

NOTE: We do NOT run upgrade/downgrade against SQLite because some migrations
use Postgres-specific DDL (pg_trgm, GIN indexes). Instead we validate
the revision graph programmatically.
"""
from __future__ import annotations

from pathlib import Path

import pytest
from alembic.config import Config
from alembic.script import ScriptDirectory

BACKEND_DIR = Path(__file__).resolve().parent.parent


def _get_script_directory() -> ScriptDirectory:
    cfg = Config(str(BACKEND_DIR / "alembic.ini"))
    cfg.set_main_option("script_location", str(BACKEND_DIR / "alembic"))
    return ScriptDirectory.from_config(cfg)


class TestAlembicMigrations:
    def test_no_duplicate_revision_ids(self) -> None:
        """Each revision ID must be unique across all migration files."""
        scripts = _get_script_directory()
        seen: dict[str, str] = {}
        for script in scripts.walk_revisions():
            if script.revision in seen:
                pytest.fail(
                    f"Duplicate revision '{script.revision}' found in "
                    f"{script.path} and {seen[script.revision]}"
                )
            seen[script.revision] = script.path or ""

    def test_single_head(self) -> None:
        """The migration chain must have exactly one head (no branches)."""
        scripts = _get_script_directory()
        heads = list(scripts.get_heads())
        assert len(heads) == 1, f"Expected 1 head, found {len(heads)}: {heads}"

    def test_linear_chain_from_base_to_head(self) -> None:
        """Every revision is reachable walking from head to base."""
        scripts = _get_script_directory()
        heads = list(scripts.get_heads())
        assert len(heads) == 1

        revisions = list(scripts.walk_revisions(head=heads[0], base="base"))
        assert len(revisions) >= 3, "Expected at least 3 migrations"

    def test_all_revisions_have_upgrade_downgrade(self) -> None:
        """Each migration must define both upgrade() and downgrade()."""
        scripts = _get_script_directory()
        for script in scripts.walk_revisions():
            module = script.module
            assert hasattr(module, "upgrade"), f"{script.revision} missing upgrade()"
            assert hasattr(module, "downgrade"), f"{script.revision} missing downgrade()"
            assert callable(module.upgrade)
            assert callable(module.downgrade)

    def test_head_revision_matches_latest_file(self) -> None:
        """The current head is the normalize_issue_tags migration."""
        scripts = _get_script_directory()
        heads = list(scripts.get_heads())
        assert "i9j0k1l2m3n4" in heads
