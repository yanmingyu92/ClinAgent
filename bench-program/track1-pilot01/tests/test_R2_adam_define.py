"""R2 (SK-002): parse Pilot01 ADaM define.xml and count datasets + ItemDefs."""

import sys
import xml.etree.ElementTree as ET
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import fixtures

# SUB-P oracle — Pilot01 cardinality (does NOT match manuscript STUDY-A)
EXPECTED_DATASET_COUNT = 5  # SK-002 SUB-P oracle (Pilot01 ADaM datasets)
EXPECTED_ITEMDEF_COUNT = 231  # SK-002 SUB-P oracle (Pilot01 ADaM ItemDefs)


def test_R2_adam_define_datasets_and_itemdefs():
    """SK-002 SUB-P: ADaM define.xml parses to N datasets / M ItemDefs."""
    tree = ET.parse(str(fixtures.ADAM_DEFINE_XML))
    root = tree.getroot()
    ns = {"odm": "http://www.cdisc.org/ns/odm/v1.3"}
    datasets = root.findall(".//odm:ItemGroupDef", ns)
    itemdefs = root.findall(".//odm:ItemDef", ns)
    n_ds = len(datasets)
    n_id = len(itemdefs)
    assert n_ds == EXPECTED_DATASET_COUNT, f"actual datasets: {n_ds}"
    assert n_id == EXPECTED_ITEMDEF_COUNT, f"actual ItemDefs: {n_id}"
