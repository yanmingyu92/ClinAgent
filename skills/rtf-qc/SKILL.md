---
name: rtf-qc
description: Compare production and QC RTF outputs for TLF validation. Identify discrepancies between outputs using the rtf-comparator MCP server. Use for QC validation and shell comparison.
license: Proprietary
metadata:
  skill_id: SK-008
  version: "1.0"
  domain: clinical-programming
  mcp_tools:
    - rtf-comparator
---

# RTF Output QC Comparator Skill

## Overview
Compare production and QC RTF outputs for TLF validation. Uses the rtf-comparator MCP server to identify discrepancies and ensure output quality.

## Triggers
- "Compare production and QC outputs for Table 14.1"
- "Validate the RTF output"
- "Check if my output matches the shell"
- "QC compare all tables"
- "Verify TLF outputs"

## Prerequisites
- Production RTF file exists
- QC RTF file exists (or shell/mock for comparison)
- Both files are complete and not corrupted

## Workflow

### Step 1: Locate Output Files
```
Common locations:
- Production: outtable/t_14_1_1.rtf
- QC: validate/qc_t_14_1_1.rtf
- Shell: documents/shells/t_14_1_1.rtf
```

### Step 2: Extract Content
```
Use: rtf-comparator.extract_rtf_content
Input: filepath
Output: Plain text content (RTF codes stripped)
```

### Step 3: Compare Files
```
Use: rtf-comparator.compare_rtf_files
Input: production_path, qc_path, ignore_whitespace
Output: Match status, differences
```

### Step 4: Generate Comparison Report
- Match status (Identical/Different)
- Content length comparison
- Specific differences (if any)
- Recommendation (Pass/Review/Fail)

## Example Interaction

**User:** "Compare production and QC for Table 14.1.1"

**Actions:**
1. Locate files:
   - Production: outtable/t_14_1_1.rtf
   - QC: validate/qc_t_14_1_1.rtf
2. Compare with whitespace normalization
3. Result: Files match!
4. Report: "✅ QC PASS - Production and QC outputs are identical"

## Comparison Modes

| Mode | Description | Use Case |
|------|-------------|----------|
| Exact Match | Byte-by-byte comparison | Final validation |
| Whitespace Normalized | Ignore spaces, tabs, line breaks | Standard QC |
| Content Only | Ignore headers, footers, page numbers | When metadata differs |

## Common Discrepancy Patterns

| Pattern | Severity | Action |
|---------|----------|--------|
| Whitespace Differences | Low | Use ignore_whitespace=true |
| Date/Time Stamps | Low | Ignore header/footer |
| Rounding Differences | Medium | Manual review required |
| Data Differences | High | Investigate program logic |

## Batch Comparison Pattern
```
For each production RTF in outtable/:
  1. Find matching QC file in validate/
  2. Compare files
  3. Record result
  
Generate summary:
  - Total files: 25
  - Matched: 23
  - Differences: 2
  - Missing QC: 0
```

## Quality Gates

### Gate 1: Pre-QC Check
- Compare vs shell
- Verify all required elements present
- Check formatting

### Gate 2: QC Validation
- Compare production vs QC
- Must be identical
- Document any acceptable differences

### Gate 3: Final Review
- All comparisons passed
- All differences documented
- Sign-off obtained

## Shell Comparison Pattern
```
Use case: Validate output matches specification
Input:
  - production_path: generated output
  - qc_path: shell from medical writing
Compare:
  - Table structure
  - Column headers
  - Row labels
  - Footnotes
```

## Related Skills
| Skill | Purpose |
|-------|---------|
| tlf-coder | Generates TLF programs |
| sas-runner | Executes TLF programs |
| log-reviewer | Reviews execution logs |
| esub-packager | Packages validated outputs |

---
**Version:** 1.0
**Status:** ✅ Defined

