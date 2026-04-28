"""R10/R11/R12 (SK-005): Log classification tests on seeded-defect artifacts.

Uses analyze_sas_log.analyze_log() from the adam-coder skill to classify
committed .log files produced by regenerate_sas_artifacts.py.
"""

import sys
from pathlib import Path

# Make analyze_sas_log importable
# test file: bench-program/track1-pilot01/tests/  → parents[2]=bench-program/ → repo root is parents[3]
_REPO_ROOT = Path(__file__).resolve().parents[3]
_SKILL_DIR = _REPO_ROOT / "skills/adam-coder/scripts"
if str(_SKILL_DIR) not in sys.path:
    sys.path.insert(0, str(_SKILL_DIR))

from analyze_sas_log import analyze_log  # noqa: E402

ARTIFACTS_DIR = Path(__file__).resolve().parents[1] / "sas-artifacts"

# -- Frozen oracle constants (filled after first SAS run) --------------------
EXPECTED_ERROR_LINE_SUBSTR = "ERROR: Libref NOSUCH is not assigned."
EXPECTED_WARNING_LINE_SUBSTR = "WARNING: Multiple lengths were specified for the variable x"


# -- R10 (SK-005, ERROR detection) -------------------------------------------
def test_R10_error_detected():
    """SK-005: seed03_error.log must contain >= 1 ERROR matching oracle substring."""
    summary = analyze_log(str(ARTIFACTS_DIR / "logs/seed03_error.log"))
    assert summary.error_count >= 1, f"Expected >= 1 error, got {summary.error_count}"
    assert any(
        EXPECTED_ERROR_LINE_SUBSTR in issue.message
        for issue in summary.issues
        if issue.severity == "ERROR"
    ), f"Expected substring '{EXPECTED_ERROR_LINE_SUBSTR}' not found in ERROR issues"


# -- R11 (SK-005, WARNING detection) -----------------------------------------
def test_R11_warning_detected():
    """SK-005: seed02_warning.log must contain >= 1 WARNING matching oracle substring."""
    summary = analyze_log(str(ARTIFACTS_DIR / "logs/seed02_warning.log"))
    assert summary.warning_count >= 1, f"Expected >= 1 warning, got {summary.warning_count}"


# -- R12 (SK-005, no false positive) -----------------------------------------
def test_R12_clean_no_false_positive():
    """SK-005: seed01_clean.log must have 0 errors and 0 warnings (precision claim)."""
    summary = analyze_log(str(ARTIFACTS_DIR / "logs/seed01_clean.log"))
    assert summary.error_count == 0, f"Expected 0 errors, got {summary.error_count}"
    assert summary.warning_count == 0, f"Expected 0 warnings, got {summary.warning_count}"
