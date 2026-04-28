---
name: esub-packager
description: Create FDA/EMA electronic submission packages following CDISC standards. Package ADaM datasets as XPT, generate define.xml, and organize deliverables. Use for regulatory submission preparation.
license: Proprietary
metadata:
  skill_id: SK-009
  version: "1.0"
  domain: clinical-programming
  mcp_tools:
    - filesystem
    - sas-dataset-reader
    - excel-spec-editor
---

# eSub Deliverable Packager Skill

## Overview
Create FDA/EMA electronic submission packages following CDISC standards. Organizes all study deliverables into the required folder structure and generates necessary metadata files.

## Triggers
- "Create eSub package"
- "Package deliverables for submission"
- "Generate define.xml"
- "Create XPT files from SAS datasets"
- "Prepare FDA submission package"

## Prerequisites
- All ADaM datasets validated and finalized
- All TLF outputs QC'd and approved
- ADaM specifications complete
- Analysis Results Metadata (ARM) available

## Workflow

### Step 1: Create eSub Folder Structure
```
esub/
├── analysis/
│   ├── adam/
│   │   ├── datasets/     (XPT files)
│   │   └── define.xml
│   └── programs/
│       ├── code/         (SAS programs)
│       └── output/       (TLF RTFs)
├── documents/
│   ├── adrg.pdf          (Analysis Data Reviewer's Guide)
│   └── sap.pdf           (Statistical Analysis Plan)
└── metadata/
    └── define.xml
```

### Step 2: Convert SAS Datasets to XPT
```
For each dataset in dataanalysis/:
  1. Read SAS7BDAT file
  2. Convert to SAS Transport (XPT) format
  3. Validate XPT file
  4. Save to esub/analysis/adam/datasets/
```

### Step 3: Generate define.xml
From ADaM specifications:
- Dataset definitions
- Variable definitions
- Value level metadata
- Controlled terminology
- Analysis results metadata

### Step 4: Copy Programs and Outputs
```
Copy:
- ADaM programs: pgmanal/*.sas → esub/analysis/programs/code/
- TLF programs: pgmanal/call_*.sas → esub/analysis/programs/code/
- TLF outputs: outtable/*.rtf → esub/analysis/programs/output/
```

### Step 5: Generate ADRG
Analysis Data Reviewer's Guide:
- Study overview
- Dataset descriptions
- Analysis methods
- Program execution order
- Known issues/deviations

### Step 6: Run eSub Validation Checks
- All required files present
- File naming conventions
- XPT file integrity
- define.xml validates against schema
- Folder structure compliance

## Example Interaction

**User:** "Create eSub package for Protocol ABC-123"

**Actions:**
1. Create esub folder structure
2. Convert 8 ADaM datasets to XPT format
3. Generate define.xml from specifications
4. Copy 25 SAS programs to code folder
5. Copy 30 RTF outputs to output folder
6. Generate ADRG.pdf
7. Run validation checks
8. Report: "✅ eSub package created successfully. 0 validation errors."

## eSub Standards

### CDISC Submission Standards
- Study Data Tabulation Model (SDTM)
- Analysis Data Model (ADaM)
- Define-XML 2.0 specification
- Dataset-XML specification

### FDA Requirements
- All analysis datasets (XPT format)
- All analysis programs (SAS source)
- All outputs (PDF/RTF)
- define.xml
- ADRG
- Reviewer's Guide

### File Naming Conventions
- Datasets: lowercase, max 8 chars (adsl.xpt, adae.xpt)
- Programs: descriptive, version controlled
- Outputs: match shell numbering (t_14_1_1.rtf)

## XPT Conversion
```sas
libname xptout xport "adsl.xpt";
data xptout.adsl;
  set dataanalysis.adsl;
run;
```

## Validation Checks

### Pre-Packaging
- All datasets validated (SK-006)
- All logs clean (SK-005)
- All outputs QC'd (SK-008)
- All programs documented

### Post-Packaging
- %esub0checks0setup macro
- FDA Validator tool
- Pinnacle 21 Community
- Manual folder structure review

## Related Skills
| Skill | Purpose |
|-------|---------|
| data-validator | Validates datasets before packaging |
| rtf-qc | Validates outputs before packaging |
| log-reviewer | Ensures clean logs |

---
**Version:** 1.0
**Status:** ✅ Defined

