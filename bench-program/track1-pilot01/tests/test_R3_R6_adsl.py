"""R3/R4/R5/R6 (SK-006): SUB-A oracles on Pilot01 ADSL.xpt."""

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import fixtures

# -- R3: ITTFL='Y' count (SUB-A) -------------------------------------------
EXPECTED_ITT_COUNT = 254  # SK-006 SUB-A oracle (Pilot01 ADSL ITTFL='Y')


def test_R3_adsl_ittfl_count():
    """SK-006 SUB-A: ADSL ITTFL='Y' count."""
    adsl = fixtures.load_adam("adsl")
    assert (adsl["ITTFL"] == "Y").sum() == EXPECTED_ITT_COUNT


# -- R4: TRT01PN Ns (SUB-A) ------------------------------------------------
EXPECTED_TRT01PN_NS = {0: 86, 54: 84, 81: 84}  # SK-006 SUB-A oracle


def test_R4_adsl_trt01pn_ns():
    """SK-006 SUB-A: TRT01PN group sizes."""
    adsl = fixtures.load_adam("adsl")
    counts = adsl.groupby("TRT01PN").size().to_dict()
    for arm, expected_n in EXPECTED_TRT01PN_NS.items():
        assert counts.get(arm, 0) == expected_n, f"TRT01PN={arm}: {counts.get(arm)}"


# -- R5: SAFFL ≤ ITTFL and EFFFL ≤ ITTFL (SUB-A) --------------------------
EXPECTED_SAFFL_LE_ITTFL = True  # SK-006 SUB-A oracle
EXPECTED_EFFFL_LE_ITTFL = True  # SK-006 SUB-A oracle


def test_R5_adsl_flag_subset():
    """SK-006 SUB-A: SAFFL and EFFFL flag counts ≤ ITTFL count."""
    adsl = fixtures.load_adam("adsl")
    itt = (adsl["ITTFL"] == "Y").sum()
    saf = (adsl["SAFFL"] == "Y").sum()
    eff = (adsl["EFFFL"] == "Y").sum()
    assert (saf <= itt) == EXPECTED_SAFFL_LE_ITTFL
    assert (eff <= itt) == EXPECTED_EFFFL_LE_ITTFL


# -- R6: Placebo age mean (SUB-A) ------------------------------------------
EXPECTED_PLACEBO_AGE_MEAN = 75.21  # SK-006 SUB-A oracle


def test_R6_adsl_placebo_age_mean():
    """SK-006 SUB-A: Placebo group mean age."""
    adsl = fixtures.load_adam("adsl")
    placebo = adsl[adsl["TRT01PN"] == 0]
    assert round(float(placebo["AGE"].mean()), 2) == EXPECTED_PLACEBO_AGE_MEAN
