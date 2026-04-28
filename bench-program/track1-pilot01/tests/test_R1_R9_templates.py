"""R1 (SK-001) and R9 (SK-009): study-setup and esub skeleton template oracles."""

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import tools

SKILL_DIR = Path(__file__).resolve().parents[3] / "skills"

# -- R1: SK-001 study-setup folder template (TPL oracle) -------------------
EXPECTED_FOLDER_COUNT = 18  # SK-001 TPL oracle (study-setup Step 2 directory count)
EXPECTED_FOLDER_NAMES: set[str] = {
    "adhoc/", "dataanalysis/", "datameta/", "datasdtm/", "documents/",
    "documents/A&R Grid/", "documents/TLF/", "documents/protocol/",
    "documents/specs/", "macrolib/", "outdata/", "outgraph/", "outlist/",
    "outlog/", "outtable/", "pgmanal/", "pgmsetup/", "validate/",
}


def test_R1_study_setup_folder_template():
    """SK-001 TPL: parse study-setup SKILL.md Step 2 directory tree."""
    skill_md = SKILL_DIR / "study-setup" / "SKILL.md"
    dirs = tools.parse_folder_template(skill_md)
    assert len(dirs) == EXPECTED_FOLDER_COUNT, f"actual count: {len(dirs)}, dirs: {sorted(dirs)}"
    assert dirs == EXPECTED_FOLDER_NAMES


# -- R9: SK-009 esub-packager skeleton (TPL oracle) -------------------------
EXPECTED_ESUB_COUNT = 12  # SK-009 TPL oracle (esub-packager Step 1 entry count)
EXPECTED_ESUB_NAMES: set[str] = {
    "analysis/", "analysis/adam/", "analysis/adam/datasets/",
    "analysis/adam/define.xml", "analysis/programs/",
    "analysis/programs/code/", "analysis/programs/output/",
    "documents/", "documents/adrg.pdf", "documents/sap.pdf",
    "metadata/", "metadata/define.xml",
}


def test_R9_esub_skeleton():
    """SK-009 TPL: parse esub-packager SKILL.md Step 1 folder tree."""
    skill_md = SKILL_DIR / "esub-packager" / "SKILL.md"
    dirs = tools.parse_esub_skeleton(skill_md)
    assert len(dirs) == EXPECTED_ESUB_COUNT, f"actual count: {len(dirs)}, dirs: {sorted(dirs)}"
    assert dirs == EXPECTED_ESUB_NAMES
