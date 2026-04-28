---
name: tlf-coder
description: Generate TLF (Tables, Listings, Figures) programs by selecting appropriate macros from the library and configuring parameters. Use when creating TLF programs from mockups or generating standard clinical outputs.
license: Proprietary
metadata:
  skill_id: SK-007
  version: "3.0"
  domain: clinical-programming
  mcp_tools:
    - macro-catalog
  scripts:
    - skills/adam-coder/scripts/search_macros.py
    - skills/adam-coder/scripts/extract_macro_params.py
    - skills/adam-coder/scripts/generate_tlf_calls.py
---

# TLF Coder Skill

## Overview
Generate TLF (Tables, Listings, Figures) programs by selecting appropriate macros from the library and configuring parameters based on requirements. Includes pre-processing, macro call, and post-processing.

## Triggers
- "Create AE summary table"
- "Generate TLF program for [output]"
- "Create macro call for demographics"
- "Generate disposition table"
- "Build TLF from mockup"

## ⚠️ CRITICAL: Naming Conventions

### Program Filename Convention
**Pattern:** `call0{macro_name}.sas`

| Macro | Correct Filename |
|-------|------------------|
| `apr0ae0summary` | `call0apr0ae0summary.sas` |
| `asr0baseline0characteristics` | `call0asr0baseline0characteristics.sas` |
| `apr0ds` | `call0apr0ds.sas` |

**Rules:**
1. Always prefix with `call0`
2. Use EXACT macro name (keep `apr0` or `asr0` as specified)
3. Word separator is `0` (zero), NOT underscore
4. Always lowercase
5. Extension is `.sas`

## Macro Knowledge Base

### Four-Level Retrieval System
```
Level 1: Quick Search Index (search_full.json)
         310 macros indexed, fast lookup by query + type

Level 2: Macro Reference (reference/*.md)
         All parameters with types, defaults, descriptions

Level 3: Study Examples (ground truth from pgmanal/)
         Working macro calls from successful study runs

Level 4: Generic Templates (templates/macro-calls/)
         Annotated parameter reference templates
```

## Workflow

### Step 1: Search for Matching Macro
```bash
python skills/adam-coder/scripts/search_macros.py \
    --query "AE summary table" \
    --type table \
    --limit 5
```

### Step 2: Get Macro Parameters
```bash
python skills/adam-coder/scripts/extract_macro_params.py \
    --macro asr0ae0summary
```

### Step 3: Generate Macro Call
```bash
python skills/adam-coder/scripts/generate_tlf_calls.py \
    --macro asr0ae0summary \
    --output ae0summary \
    --population "saffl='Y'"
```

## Query-to-Macro Quick Reference

| Query Keywords | Macro | Output Type |
|----------------|-------|-------------|
| AE summary | `asr0ae0summary` | table |
| AE by toxicity grade | `asr0ae0by0max0toxgr` | table |
| Demographics, age, gender | `asr0age0gender` | table |
| Baseline characteristics | `asr0baseline0characteristics` | table |
| Disposition | `asr0ds` | table |
| Concomitant medications | `asr0cm` | table |
| Extent of exposure | `asr0extent0of0exposure` | table |
| Kaplan-Meier plot | `kmplot` | figure |

## Standard Populations

| Population | Filter | Variable |
|------------|--------|----------|
| APaT | `apatfl='Y'` | ADSL.APATFL |
| Safety | `saffl='Y'` | ADSL.SAFFL |
| ITT | `ittfl='Y'` | ADSL.ITTFL |
| Per-Protocol | `pprotfl='Y'` | ADSL.PPROTFL |

## Program Structure (Ground Truth Pattern)

```sas
%let pgmname= call0apr0ae0summary;

proc printto log="%sysfunc(pathname(fptolg,f))/&pgmname..log"
    print="%sysfunc(pathname(fptol,f))/&pgmname..lst" new;
run;

/*--- Header with study info ---*/

%*- Step 01: Initialization -*;
%rtfsymbl;

%*- Step 02: Read input data and preprocessing -*;
data adae; set lptda.adae; where apatfl="Y"; run;
data adsl; set lptda.adsl; where apatfl="Y"; run;

%*- Step 03: Call ASR macro -*;
%apr0ae0summary(
    population_from=adsl
   ,population_where=%str(apatfl='Y')
   ,observation_from=adae
   ,display_totals=Y
   ,rename_output=ae0summary
);

proc printto; run;

%*- Step 04: Log Checker -*;
%logchecker(input_fileref=fptolg,filelist=&pgm,output_filename=&pgm);

%*- Step 05: Clean up -*;
%wrapup;
```

## Success Criteria
- [ ] Program filename follows `call0{macro_name}.sas` convention
- [ ] Full header template included
- [ ] `proc printto` log/lst redirection at start
- [ ] Correct macro selected for requirement
- [ ] Required parameters explicitly set
- [ ] Population filter applied correctly
- [ ] `%logchecker` and `%wrapup` calls included

## Related Skills
| Skill | Purpose |
|-------|---------|
| macro-catalog | Search and retrieve macro info |
| sas-runner | Execute TLF programs |
| log-reviewer | Check for errors |
| rtf-qc | Validate output format |

---
**Version:** 3.0
**Status:** ✅ Implemented (Ground Truth Aligned)

