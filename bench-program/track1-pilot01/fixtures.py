"""Pilot01 fixture paths, domain enumerations, and dataset loaders."""

from pathlib import Path

import pandas as pd
import pyreadstat

SUBMODULE_ROOT: Path = Path(__file__).resolve().parent / "external/eSubmission-Benchmark"
PINNED_COMMIT: str = "658fcc05506b169a27dee6e2c3a1ccdaaf64a716"

# ---------------------------------------------------------------------------
# Frozen domain enumerations (lower-case, alphabetical)
# ---------------------------------------------------------------------------
SDTM_DOMAINS: tuple[str, ...] = (
    "ae", "cm", "dm", "ds", "ex", "lb", "mh", "qs", "relrec", "sc",
    "se", "suppae", "suppdm", "suppds", "supplb", "sv", "ta", "te",
    "ti", "ts", "tv", "vs",
)

ADAM_DOMAINS: tuple[str, ...] = (
    "adadas", "adae", "adlbc", "adsl", "adtte",
)

# ---------------------------------------------------------------------------
# Raw paths (Path objects, no I/O)
# ---------------------------------------------------------------------------
SDTM_DEFINE_XML: Path = SUBMODULE_ROOT / "04_sdtm/define.xml"
ADAM_DEFINE_XML: Path = SUBMODULE_ROOT / "05_adam/define.xml"
SDTM_SPEC_XLSX: Path = SUBMODULE_ROOT / "04_sdtm/SDTM_Specifications.xlsx"
ADAM_SPEC_XLSX: Path = SUBMODULE_ROOT / "05_adam/ADaM_Specifications.xlsx"
PROTOCOL_MD: Path = SUBMODULE_ROOT / "01_study_design/protocol/CDISCPilot01_Protocol.md"
SAP_MD: Path = SUBMODULE_ROOT / "01_study_design/sap/CDISCPilot01_SAP.md"
ACRF_DIR: Path = SUBMODULE_ROOT / "02_data_collection/acrf"
MOCK_TEMPLATES_DIR: Path = SUBMODULE_ROOT / "06_tlfs/mock_templates"
TLF_PDF_DIR: Path = SUBMODULE_ROOT / "06_tlfs/outputs/pdf"
TLF_RTF_DIR: Path = SUBMODULE_ROOT / "06_tlfs/outputs/rtf"


def sdtm_xpt(domain: str) -> Path:
    """Return the path to a SDTM XPT file for *domain*."""
    if domain not in SDTM_DOMAINS:
        raise ValueError(
            f"Unknown SDTM domain '{domain}'; allowed: {SDTM_DOMAINS}"
        )
    return SUBMODULE_ROOT / f"04_sdtm/datasets/{domain}.xpt"


def adam_xpt(domain: str) -> Path:
    """Return the path to an ADaM XPT file for *domain*."""
    if domain not in ADAM_DOMAINS:
        raise ValueError(
            f"Unknown ADaM domain '{domain}'; allowed: {ADAM_DOMAINS}"
        )
    return SUBMODULE_ROOT / f"05_adam/datasets/{domain}.xpt"


# ---------------------------------------------------------------------------
# Loaders (lazy — no I/O at import time)
# ---------------------------------------------------------------------------
def load_sdtm(domain: str) -> pd.DataFrame:
    """Load a SDTM domain XPT and return a DataFrame with upper-cased columns."""
    df, _ = pyreadstat.read_xport(str(sdtm_xpt(domain)))
    df.columns = [c.upper() for c in df.columns]
    return df


def load_adam(domain: str) -> pd.DataFrame:
    """Load an ADaM domain XPT and return a DataFrame with upper-cased columns."""
    df, _ = pyreadstat.read_xport(str(adam_xpt(domain)))
    df.columns = [c.upper() for c in df.columns]
    return df
