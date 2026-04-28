---
name: sas-runner
description: Execute SAS programs in batch or interactive mode, monitor completion, and manage dependencies. Use when running ADaM programs, TLF production, or any SAS execution tasks.
license: Proprietary
metadata:
  skill_id: SK-004
  version: "1.0"
  domain: clinical-programming
  mcp_tools:
    - launch-process
    - read-process
    - filesystem
  scripts:
    - skills/adam-coder/scripts/run_sas_program.py
    - skills/adam-coder/scripts/sas_iom_runner.py
---

# SAS Program Runner Skill

## Overview
Execute SAS programs and monitor their completion. Handles both interactive and batch execution, manages dependencies, and provides real-time status updates.

## Triggers
- "Run the ADSL program"
- "Execute all ADaM programs"
- "Submit [program].sas"
- "Run the TLF programs in batch"
- "Check if the program finished"

## Prerequisites
- SAS installation available (SAS 9.4 or later)
- Program files exist and are syntactically valid
- Required input datasets available
- Startup/autoexec files configured

## Workflow

### Step 1: Validate Program Exists
- Program file exists at specified path
- File has .sas extension
- File is not empty

### Step 2: Check Dependencies
- startup.sas or autoexec.sas exists
- Required input datasets exist
- Macro library accessible
- Output directories exist

### Step 3: Execute SAS Program
```bash
# Batch Mode (Windows)
sas -sysin "program.sas" -log "program.log" -print "program.lst"

# Using SAS Foundation
"C:\Program Files\SASHome\SASFoundation\9.4\sas.exe" -sysin program.sas
```

### Step 4: Monitor Execution
- Process status (running/completed)
- Log file creation and updates
- Output file generation
- Execution time

### Step 5: Capture Results
- Log file path
- Output dataset paths
- Listing/RTF output paths
- Execution duration
- Return code

## Example Interaction

**User:** "Run the ADSL program"

**Actions:**
1. Locate ADSL.sas in pgmanal directory
2. Verify startup.sas exists in pgmsetup
3. Check SDTM input datasets exist
4. Execute: `sas -sysin pgmanal/adsl.sas -log outlog/adsl.log`
5. Monitor log file for completion
6. Report: "ADSL completed in 45 seconds"
7. Trigger SK-005 (Log Reviewer) automatically

## Output Artifacts
| Type | Location | Extension |
|------|----------|-----------|
| Log file | outlog/ | .log |
| Dataset | dataanalysis/ | .sas7bdat |
| Listing | outlist/ | .lst |
| RTF output | outtable/ | .rtf |

## Batch Execution Patterns

### Sequential Execution
```
For each program in list:
  1. Execute program
  2. Wait for completion
  3. Check log for errors
  4. If error: stop and report
  5. If success: continue to next
```

### Parallel Execution
```
For each program in list:
  1. Launch program (non-blocking)
  2. Track process ID
  
Wait for all processes:
  1. Monitor each process
  2. Collect results
  3. Report summary
```

## Common Scenarios

### Single ADaM Program
```
Input: pgmanal/adsl.sas
Steps:
  1. Validate dependencies
  2. Execute with batch mode
  3. Monitor completion
  4. Review log (SK-005)
  5. Validate dataset (SK-006)
```

### All ADaM Programs
```
Input: pgmanal/*.sas
Steps:
  1. Get list of all .sas files
  2. Sort by dependency order (ADSL first)
  3. Execute in sequence
  4. Collect all logs
  5. Generate summary report
```

## Error Handling
| Error | Resolution |
|-------|------------|
| SAS not found | Provide installation instructions |
| Program not found | List available programs |
| Dependencies missing | Report specific missing files |
| Execution fails | Parse log for error details |
| Timeout | Ask user to extend wait time |

## Related Skills
| Skill | Purpose |
|-------|---------|
| adam-coder | Generates programs to run |
| log-reviewer | Reviews execution logs |
| data-validator | Validates output datasets |

---
**Version:** 1.0
**Status:** ✅ Implemented

