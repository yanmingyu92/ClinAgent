"""Integrity tests: verify submodule pin and manifest SHA-256 hashes."""

import hashlib
import json
import subprocess
import sys
from pathlib import Path

# Enable import from the track1-pilot01 package (dash in bench-program is not
# a valid Python identifier, so we add the directory to sys.path).
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import fixtures  # noqa: E402

MANIFEST = Path(__file__).resolve().parents[1] / "manifest.json"


def test_pinned_commit():
    """Submodule HEAD must match the pinned commit in fixtures."""
    head = subprocess.run(
        ["git", "-C", str(fixtures.SUBMODULE_ROOT), "rev-parse", "HEAD"],
        capture_output=True, text=True, check=True,
    ).stdout.strip()
    assert head == fixtures.PINNED_COMMIT


def test_manifest_matches():
    """Re-hash every file listed in manifest.json and verify integrity."""
    data = json.loads(MANIFEST.read_text(encoding="utf-8"))
    for rel, expected in data["files"].items():
        h = hashlib.sha256()
        with open(fixtures.SUBMODULE_ROOT / rel, "rb") as fh:
            for chunk in iter(lambda: fh.read(65536), b""):
                h.update(chunk)
        actual = h.hexdigest()
        assert actual == expected, f"hash mismatch: {rel}"
