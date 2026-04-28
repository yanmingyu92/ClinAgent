# ClinAgent — A Five-Layer Architecture for Autonomous Clinical Trial Statistical Programming

This repository contains the companion code for the manuscript *ClinAgent: A Five-Layer Architecture for Autonomous Clinical Trial Statistical Programming*, submitted to Biometrical Programming.

## Repository Structure

```
ClinAgent/
├── skills/                  # Nine ClinAgent skill definitions
│   ├── study-setup/         # SK-001 Study setup
│   ├── adam-spec-editor/    # SK-002 ADaM spec editing
│   ├── adam-coder/          # SK-003 ADaM coding (+ log analyzer)
│   ├── sas-runner/          # SK-004 SAS execution
│   ├── log-reviewer/        # SK-005 SAS log review
│   ├── data-validator/      # SK-006 Dataset validation
│   ├── tlf-coder/           # SK-007 TLF coding
│   ├── rtf-qc/              # SK-008 RTF quality control
│   └── esub-packager/       # SK-009 eSubmission packaging
├── mcp-servers/             # Five MCP server implementations
│   ├── sas-dataset-reader/
│   ├── excel-spec-editor/
│   ├── sas-log-analyzer/
│   ├── rtf-comparator/
│   └── macro-catalog/
├── bench-program/           # Benchmark reproducibility suite
│   └── track1-pilot01/      # Track 1: Pilot01 reproducibility floor
│       ├── tests/           # 15 pytest tests
│       └── sas-artifacts/   # Seed SAS programs and logs
├── .github/workflows/       # CI: Track 1 Pilot01 tests
├── .gitmodules              # eSubmission-Benchmark submodule
└── LICENSE                  # Apache-2.0
```

## Five-Layer Architecture

| Layer | Components |
|-------|-----------|
| L1 — Orchestration | Agent loop, skill router, state manager |
| L2 — Skills | 9 domain skills (SK-001 to SK-009) |
| L3 — MCP Servers | 5 Model Context Protocol servers |
| L4 — Substrate | CDISC Pilot01 SDTM/ADaM data |
| L5 — Domain Knowledge | CDISC controlled terminology, define.xml |

## Track 1 — Pilot01 Reproducibility Floor

The `bench-program/track1-pilot01/` directory contains 15 pytest tests that verify baseline reproducibility against the CDISC SDTM/ADaM Pilot Project substrate. These tests cover:

- Template matching (R1, R9)
- ADaM define.xml structure (R2)
- ADSL population and endpoint verification (R3–R6)
- RTF table parsing (R7–R8)
- SAS log analysis (R10–R12)

### Running Tests

```bash
cd bench-program/track1-pilot01
pip install -r requirements.txt
pytest tests/ -v
```

> Tests require the eSubmission-Benchmark submodule at `bench-program/track1-pilot01/external/eSubmission-Benchmark/`.

## License

- Code: Apache-2.0

## Preprint

Jaime Yan. *ClinAgent: A Five-Layer Architecture for Autonomous Clinical Trial Statistical Programming.* medRxiv (2026).
DOI: [10.64898/2026.01.09.26343542](https://doi.org/10.64898/2026.01.09.26343542)
URL: https://www.medrxiv.org/content/10.64898/2026.01.09.26343542v1

## Citation

If you use this work, please cite:

```bibtex
@article{yan2026clinagent,
  title={ClinAgent: A Five-Layer Architecture for Autonomous Clinical Trial Statistical Programming},
  author={Yan, Jaime},
  journal={medRxiv},
  year={2026},
  doi={10.64898/2026.01.09.26343542},
  url={https://www.medrxiv.org/content/10.64898/2026.01.09.26343542v1}
}
```
