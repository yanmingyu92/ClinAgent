---
name: data-validator
description: Validate ADaM datasets against specifications, ensuring CDISC compliance and data quality. Use for QC validation, spec compliance checks, and production vs QC dataset comparison.
license: Proprietary
metadata:
  skill_id: SK-006
  version: "1.0"
  domain: clinical-programming
  mcp_tools:
    - sas-dataset-reader
    - excel-spec-editor
  scripts:
    - skills/adam-coder/scripts/validate_dataset_vs_spec.py
---

# ADaM Dataset Validator Skill

## Overview
Validate ADaM datasets against their specifications, ensuring compliance with CDISC standards and study requirements. Combines dataset reading and spec checking capabilities.

## Triggers
- "Validate ADSL against the spec"
- "Check if ADAE matches the specification"
- "Verify all ADaM datasets"
- "Compare dataset to spec"
- "Run validation checks on [dataset]"

## Prerequisites
- ADaM dataset exists (*.sas7bdat)
- ADaM specification Excel file available
- Specification sheet for domain exists

## Workflow

### Step 1: Read Dataset Metadata
```
Use: sas-dataset-reader.get_sas_metadata
Input: dataset path (e.g., dataanalysis/adsl.sas7bdat)
Output: Variable list, types, lengths, observation count
```

### Step 2: Read Specification
```
Use: excel-spec-editor.read_adam_spec
Input: spec file path, sheet name
Output: Expected variables, types, lengths, labels
```

### Step 3: Compare Variables
- All spec variables present in dataset
- No unexpected variables in dataset
- Variable types match (Char vs Num)
- Variable lengths match
- Variable labels match

### Step 4: Validate Data Content
- Required variables not null
- Value ranges appropriate
- Controlled terminology compliance
- Date formats valid

### Step 5: CDISC Compliance Checks
- Required CDISC variables present (STUDYID, USUBJID, etc.)
- Variable naming conventions
- Variable order (key vars first)
- Dataset label present

## Example Interaction

**User:** "Validate ADSL"

**Actions:**
1. Read dataanalysis/adsl.sas7bdat metadata (250 obs, 45 variables)
2. Read spec from Excel (ADSL sheet, 45 expected variables)
3. Compare:
   - ✅ All 45 spec variables present
   - ✅ All types match
   - ⚠️ AGE65FL length is 2, spec says 1
   - ✅ All labels match
4. Data checks:
   - ✅ USUBJID unique (250 unique values)
   - ✅ No missing STUDYID
   - ✅ AGE range: 18-85 (valid)
5. Report: "ADSL validation: PASS with 1 warning"

## Validation Categories

### Category 1: Structure Validation
- Variable presence
- Variable order
- Variable types
- Variable lengths
- Dataset attributes

### Category 2: Metadata Validation
- Variable labels
- Variable formats
- Dataset label
- Sort order

### Category 3: Content Validation
- Required fields populated
- Value ranges
- Controlled terminology
- Cross-variable consistency

### Category 4: CDISC Compliance
- Required variables present
- Naming conventions
- Standard variable attributes

## Common Validation Issues

| Issue | Severity | Fix |
|-------|----------|-----|
| Missing Variable | High | Add to ADaM program or remove from spec |
| Type Mismatch | High | Correct variable type in program |
| Length Mismatch | Medium | Update spec or adjust program |
| Missing Values | Medium | Investigate data source |

## QC Validation Pattern

### Compare Production vs QC Dataset
```
Use: sas-dataset-reader.compare_sas_datasets
Input: 
  - base_path: production dataset
  - compare_path: QC dataset
  - key_vars: [USUBJID, PARAMCD, AVISIT]
Output:
  - Match rate
  - Differences by record
  - Variable-level discrepancies
```

## Batch Validation
```
For each dataset in dataanalysis/:
  1. Find corresponding spec sheet
  2. Run validation
  3. Collect results
  
Generate summary:
  - Total datasets: 8
  - Passed: 6
  - Warnings: 2
  - Failed: 0
```

## Related Skills
| Skill | Purpose |
|-------|---------|
| sas-runner | Executes programs that create datasets |
| log-reviewer | Reviews execution logs |
| adam-spec-editor | Manages specifications |
| rtf-qc | Validates TLF outputs |

---
**Version:** 1.0
**Status:** ✅ Defined

