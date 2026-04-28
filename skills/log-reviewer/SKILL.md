---
name: log-reviewer
description: Analyze SAS program logs to identify errors, warnings, and notes. Classify issues by severity and provide actionable fix suggestions. Use after program execution for QC validation.
license: Proprietary
metadata:
  skill_id: SK-005
  version: "2.0"
  domain: clinical-programming
  mcp_tools:
    - sas-log-analyzer
  scripts:
    - skills/adam-coder/scripts/analyze_sas_log.py
---

# SAS Log Reviewer Skill

## Overview
Analyzes SAS log files after program execution, identifies errors/warnings, and validates output artifacts. Integrates with the standard clinical programming folder structure to provide comprehensive execution status.

## Triggers
- "Review the log for ADSL"
- "Check for errors in the log"
- "Analyze all logs in outlog directory"
- "What went wrong with this program?"
- "Summarize the log results"

## Standard Folder Structure
```
protocol-folder/
├── outlog/           # Log files (.log, .html)
├── outlist/          # Listings and generated code
├── dataanalysis/     # Output ADaM datasets
├── pgmsetup/         # Source programs
└── documents/specs/  # Specification files
```

## Workflow

### Step 1: Run Log Analyzer Script
```bash
python skills/adam-coder/scripts/analyze_sas_log.py \
    --log path/to/outlog/program.log \
    --output text
```

### Step 2: Output Includes
- **Status**: CLEAN / WARNING / ERROR
- **Counts**: Errors, Warnings, Notes
- **Runtime**: Total execution time
- **Related Files**: All output artifacts found
- **Datasets Created**: Final datasets with obs/var counts
- **Issues**: Categorized problems with recommendations

## Issue Categories
| Category | Examples | Severity |
|----------|----------|----------|
| `syntax` | Missing semicolon, invalid option | ERROR |
| `data` | Variable not found, dataset missing | ERROR |
| `macro` | Unresolved &variable | WARNING/ERROR |
| `merge` | Duplicate BY values | WARNING |
| `conversion` | Numeric/character mismatch | WARNING |
| `general` | Other issues | Varies |

## Example Output
```
======================================================================
SAS LOG ANALYSIS: ADSL
======================================================================
Status: ✅ CLEAN (or ⚠️ WARNING or ❌ ERROR)
Errors: 0 | Warnings: 2 | Notes: 1394
Runtime: 106.35 seconds

----------------------------------------------------------------------
OUTPUT FILES:
----------------------------------------------------------------------
  [✓] log: outlog/adsl.log
  [✓] html_log: outlog/adsl.html
  [✓] listing: outlist/adsl.lst
  [✓] dataset: dataanalysis/adsl.sas7bdat

----------------------------------------------------------------------
DATASETS CREATED:
----------------------------------------------------------------------
  LPTDA.ADSL: 669 obs, 56 vars
======================================================================
```

## Quality Checks
| Status | Criteria | Action |
|--------|----------|--------|
| ✅ CLEAN | 0 errors, 0 significant warnings | Proceed to validation |
| ⚠️ WARNING | 0 errors, has warnings | Review warnings, may proceed |
| ❌ ERROR | Has errors | Fix errors before proceeding |

## Common Error Patterns
| Pattern | Message | Fix |
|---------|---------|-----|
| Missing Dataset | `File WORK.TEMP does not exist` | Check previous step |
| Unresolved Macro | `symbolic reference VAR not resolved` | Define macro variable |
| Merge Duplicates | `MERGE has more than one data set with repeats` | Ensure BY vars unique |
| Variable Missing | `Variable AGE not found` | Verify in input dataset |

## Benign Errors to Ignore
- `%logchecker` "File is in use" - Log being read while written
- `ERROR: Errors printed on page X` - Summary line, not new error
- SAS license expiration warnings

## Integration with Workflow
```
┌─────────────┐     ┌─────────────┐     ┌─────────────┐     ┌─────────────┐
│  SK-003     │     │  SK-004     │     │  SK-005     │     │  SK-006     │
│  Generate   │ ──► │  Execute    │ ──► │  Review     │ ──► │  Validate   │
│  Code       │     │  SAS        │     │  Log        │     │  Data       │
└─────────────┘     └─────────────┘     └─────────────┘     └─────────────┘
```

## Related Skills
| Skill | Purpose |
|-------|---------|
| sas-runner | Executes programs that generate logs |
| data-validator | Validates output datasets |
| adam-coder | Generates programs to review |

---
**Version:** 2.0
**Status:** ✅ Implemented
**Script:** `skills/adam-coder/scripts/analyze_sas_log.py`

