---
name: study-setup
description: Initialize clinical study folder structure with all required directories, startup files, and templates. Use when starting a new clinical study, setting up analysis project, or replicating existing study structure for a new protocol.
license: Proprietary
metadata:
  skill_id: SK-001
  version: "1.0"
  domain: clinical-programming
  mcp_tools:
    - filesystem
    - sas-dataset-reader
    - excel-spec-editor
---

# Study Setup Skill

## Overview
Initialize a new clinical study folder structure with all required directories and template files, following standard clinical programming conventions.

## Triggers
- "Create new study folder"
- "Initialize study structure"
- "Setup new protocol"
- "Create folder structure for [compound]"
- "Replicate study structure"

## Required Inputs

### Core Protocol Information
| Input | Description | Example |
|-------|-------------|---------|
| `compound` | Compound identifier | "compound123" |
| `indication` | Therapeutic indication | "indication" |
| `protocol_number` | Protocol number | "001" |
| `deliverable` | Submission round | "sr1" |

### Optional Inputs
- `environment`: "test" or "prod" (default: "test")
- `cutoff_date`: Data cutoff date
- `meddra_version`: MedDRA dictionary version
- `whodd_version`: WHO Drug Dictionary version

## Workflow

### Step 1: Extract Protocol Information
From protocol PDF or manual input, identify:
- Protocol number (e.g., "1234-001-00" → compound="compound1234", protocol="001")
- Study phase
- Therapeutic area/indication

### Step 2: Create Directory Structure
```
{project}/{study_name}/
├── adhoc/                    # Ad-hoc analysis programs
├── dataanalysis/             # ADaM output datasets
├── datasdtm/                 # SDTM source datasets
├── datameta/                 # Metadata files
├── documents/                # Study documents
│   ├── A&R Grid/
│   ├── TLF/
│   ├── protocol/
│   └── specs/
├── macrolib/                 # Macro libraries
├── outdata/                  # Output data files
├── outgraph/                 # Output graphs
├── outlist/                  # Output listings
├── outlog/                   # SAS log files
├── outtable/                 # Output tables
├── pgmanal/                  # TLF programs
├── pgmsetup/                 # ADaM programs
└── validate/                 # Validation programs
```

### Step 3: Create Startup Files
Generate `startup-idp-remote-{compound}-{protocol}.sas` with:
- Library definitions (lptda, lptmt, lptss, etc.)
- Filename definitions (fptog, fptol, fptolg, fptotb)
- SAS autocall paths
- Global macro variables

### Step 4: Generate Configuration
Create `study_config.yaml`:
```yaml
study:
  compound: "{compound}"
  indication: "{indication}"
  protocol: "{protocol_number}"
  deliverable: "{deliverable}"
  project: "{compound}-{indication}"
  study_name: "prot{protocol_number}-{deliverable}"

paths:
  root: "{environment}/{project}/{study_name}"
  dataanalysis: "dataanalysis"
  datasdtm: "datasdtm"
  pgmsetup: "pgmsetup"
  pgmanal: "pgmanal"
```

## Success Criteria
- [ ] All required directories created
- [ ] startup-*.sas configured with correct paths
- [ ] study_config.yaml populated
- [ ] ADaM template programs copied to pgmsetup/
- [ ] TLF template programs copied to pgmanal/

## Related Skills
| Skill | Purpose |
|-------|---------|
| protocol-extractor | Extract info from protocol PDF |
| spec-editor | Create/edit ADaM specifications |
| adam-coder | Develop ADaM programs |
| tlf-coder | Develop TLF programs |

## Integration
This skill is implemented by `protocol-extractor` scripts:
- `extract_protocol_info.py` - Extract from PDF
- `create_study_folder.py` - Create folder structure

---
**Version:** 1.0
**Status:** ✅ Defined

