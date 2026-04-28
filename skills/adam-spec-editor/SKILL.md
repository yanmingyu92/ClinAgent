---
name: adam-spec-editor
description: Fill, edit, and validate ADaM specification Excel files. Use when filling blank ADaM spec templates from protocol/mock TLFs, copying from reference specs, adding/modifying variables and derivations, or comparing specs for accuracy validation.
license: Proprietary
metadata:
  skill_id: SK-002
  version: "2.0"
  domain: clinical-programming
  mcp_tools:
    - excel-spec-editor
    - filesystem
---

# ADaM Specification Editor Skill

## Overview
Read, fill, and modify ADaM (Analysis Data Model) specification Excel files. Fill specs from reference documents or generate derivations based on protocol requirements and mock TLFs.

## Triggers
- "Fill the ADaM spec template"
- "Update the ADSL spec"
- "Add a new variable to the spec"
- "Compare the generated spec with reference"
- "Create derivations for [domain]"

## Key Files

| File Type | Location |
|-----------|----------|
| Spec Template | `{study}/documents/specs/adam dataset specification master templates.xlsm` |
| Reference Spec | `{study}/documents/specs/*-ADaMIG-Specification*.xlsm` |
| Mock TLF Specs | `{study}/mock_tlf_specs.json` |

## Workflow

### Approach 1: From Reference Spec (100% accuracy)
When a completed reference spec exists:
```bash
python scripts/fill_adam_spec.py \
  --template "path/to/template.xlsm" \
  --reference "path/to/reference.xlsm" \
  --output "path/to/output.xlsm"
```

### Approach 2: TLF-Driven Optimization (~57% accuracy)
When NO reference exists:
```bash
python scripts/optimize_spec.py \
  --template "path/to/template.xlsm" \
  --output "path/to/optimized.xlsm" \
  --mock-tlf "path/to/mock_tlf_specs.json"
```

### Approach 3: Compare & Validate
```bash
python scripts/compare_specs.py \
  --generated "path/to/generated.xlsm" \
  --reference "path/to/reference.xlsm" \
  --output "path/to/comparison.json"
```

## Spec Structure

### Standard Columns (A through N)
| Col | Name | Description |
|-----|------|-------------|
| A | Variable Name | UPPERCASE, max 32 chars |
| B | Label | Description, max 40 chars |
| C | Type | Char, integer, Datetime |
| D | Length | Variable length |
| E | Significant Digits | For numeric |
| F | Format | SAS format |
| G | Source | SDTM source or 'Derived' |
| H | Origin | Assigned, Derived, Predecessor |
| I | Derivation | SAS-like logic |

## Standard ADaM Domains

| Domain | Description | Key Variables |
|--------|-------------|---------------|
| ADSL | Subject Level | USUBJID, TRT01P, AGE, SEX, SAFFL, ITTFL |
| ADAE | Adverse Events | AEDECOD, AEBODSYS, TRTEMFL, AESER |
| ADLB | Lab Results | PARAMCD, AVAL, BASE, CHG, ABLFL |
| ADEG | ECG Results | PARAMCD, AVAL, BASE, CHG, CRIT1FL |
| ADVS | Vital Signs | PARAMCD, AVAL, BASE, CHG |
| ADEX | Exposure | PARAMCD, AVAL, ASTDT, AENDT |
| ADCM | Conmed | CMDECOD, CMCAT, ASTDT, AENDT |

## Derivation Patterns

### Direct Copy from SDTM
```sas
USUBJID = DM.USUBJID;
```

### Conditional Assignment
```sas
if AGE >= 65 then AGEGR1 = '>=65';
else if AGE >= 18 then AGEGR1 = '18-64';
else AGEGR1 = '<18';
```

### Date Calculations
```sas
TRTSDT = input(EX.EXSTDTC, yymmdd10.);
TRTEDY = ADT - TRTSDT + 1;
```

### Baseline Flag
```sas
if AVISIT = 'Baseline' and DTYPE = '' then ABLFL = 'Y';
```

## Accuracy Metrics

| Approach | Variable Accuracy | Derivation Accuracy |
|----------|-------------------|---------------------|
| Reference copy | 100% | 100% |
| TLF-driven (conservative) | 57% | 72% |
| Requirements-only (strict) | 12% | 52% |

## Related Skills
| Skill | Purpose |
|-------|---------|
| mock-parser | Provides mock_tlf_specs.json input |
| adam-coder | Uses spec to generate SAS programs |
| data-validator | Validates datasets against spec |

## Implementation
See `skills/spec-editor/` for production scripts:
- `optimize_spec.py` - TLF-driven optimization
- `compare_specs.py` - Accuracy validation
- `fill_adam_spec.py` - Reference-based filling

---
**Version:** 2.0
**Status:** ✅ Implemented

