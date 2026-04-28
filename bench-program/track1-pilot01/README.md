# Track 1 — Pilot01 Reproducibility

## One-command reproduce

```bash
git clone --recursive <repo-url> \
  && pip install -r bench-program/track1-pilot01/requirements.txt \
  && pytest bench-program/track1-pilot01 -q
```

## What this folder is

Deterministic, publicly reproducible substrate for all Track 1 (Pilot01) claims
in the ClinAgent manuscript. Single source of truth:
[`bench-program/PLANNER.md`](../PLANNER.md).

## Substrate provenance

- **Repository:** <https://github.com/yanmingyu92/eSubmission-Benchmark>
- **Pinned commit:** `658fcc05506b169a27dee6e2c3a1ccdaaf64a716`
- **License:** CC-BY-4.0 (CDISC Pilot01 study data)

## Scope today

WU-1.3 — R1–R9 reproducible-claim tests + P1 rtf-comparator parity test.

## Building rtf-comparator (for P1)

```bash
cd mcp-servers/rtf-comparator && npm install && npx tsc
```

Produces `dist/index.js` consumed by P1. `node_modules/` is gitignored.

## Integrity

`manifest.json` pins the SHA-256 digest of every consumed file. Regenerate:

```bash
python bench-program/track1-pilot01/scripts/build_manifest.py
```

Drift is detected by `pytest bench-program/track1-pilot01/tests/test_integrity.py -q`.

## CI

![CI](https://github.com/<org>/<repo>/actions/workflows/track1-pilot01.yml/badge.svg)

Every push and PR runs R-tests, tex primitive parity, and RESULTS.md drift detection.

Local pre-push mirror:

```bash
bash bench-program/track1-pilot01/scripts/ci_smoke.sh
```

See [`RESULTS.md`](RESULTS.md) for reproduction output and
[`manuscript_audit.md`](manuscript_audit.md) for the §6 numeric inventory.
