"""R7/R8 (SK-008): RTF QC comparison tests via Python mirror of rtf-comparator."""

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import fixtures
import tools

TLF_PRIMARY = fixtures.TLF_RTF_DIR / "tlf-primary.rtf"
TLF_EFFICACY = fixtures.TLF_RTF_DIR / "tlf-efficacy.rtf"


# -- R7: RTF self-compare (TPL oracle, always match=True) -------------------
def test_R7_rtf_self_compare():
    """SK-008 TPL: tlf-primary.rtf vs itself must match."""
    result = tools.rtf_compare(TLF_PRIMARY, TLF_PRIMARY)
    assert result["match"] is True
    assert result["production_length"] == result["qc_length"]


# -- R8: RTF cross-compare (SUB-P oracle, match=False) ----------------------
# Frozen after first run observation
EXPECTED_R8_MATCH = False  # SK-008 SUB-P oracle
EXPECTED_R8_PROD_LEN = 723  # SK-008 SUB-P oracle (Pilot01 tlf-primary.rtf length)
EXPECTED_R8_QC_LEN = 304  # SK-008 SUB-P oracle (Pilot01 tlf-efficacy.rtf length)


def test_R8_rtf_cross_compare():
    """SK-008 SUB-P: tlf-primary.rtf vs tlf-efficacy.rtf must differ."""
    result = tools.rtf_compare(TLF_PRIMARY, TLF_EFFICACY)
    assert result["match"] == EXPECTED_R8_MATCH
    assert result["production_length"] == EXPECTED_R8_PROD_LEN, \
        f"actual production_length: {result['production_length']}"
    assert result["qc_length"] == EXPECTED_R8_QC_LEN, \
        f"actual qc_length: {result['qc_length']}"
