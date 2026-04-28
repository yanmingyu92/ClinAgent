"""P1: rtf-comparator parity — TS server vs Python mirror."""

import json
import shutil
import subprocess
import sys
from pathlib import Path

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import fixtures
import tools

TLF_PRIMARY = fixtures.TLF_RTF_DIR / "tlf-primary.rtf"
TLF_EFFICACY = fixtures.TLF_RTF_DIR / "tlf-efficacy.rtf"
DIST_JS = Path(__file__).resolve().parents[3] / "mcp-servers" / "rtf-comparator" / "dist" / "index.js"


def _skip_if_no_node():
    if shutil.which("node") is None:
        pytest.skip("Node >=18 not available; skipping rtf-comparator parity check (Python mirror still validated)")
    if not DIST_JS.exists():
        pytest.skip("mcp-servers/rtf-comparator/dist/ not built; run: cd mcp-servers/rtf-comparator && npm i && npx tsc")


def test_P1_rtf_comparator_parity():
    """TS rtf-comparator and Python tools.rtf_compare must agree on tlf-primary vs tlf-efficacy."""
    _skip_if_no_node()
    py_result = tools.rtf_compare(TLF_PRIMARY, TLF_EFFICACY)

    proc = subprocess.Popen(
        ["node", str(DIST_JS)],
        stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=subprocess.PIPE,
    )
    messages = [
        {"jsonrpc": "2.0", "id": 1, "method": "initialize", "params": {
            "protocolVersion": "2024-11-05", "capabilities": {},
            "clientInfo": {"name": "test", "version": "1.0"},
        }},
        {"jsonrpc": "2.0", "method": "notifications/initialized"},
        {"jsonrpc": "2.0", "id": 2, "method": "tools/call", "params": {
            "name": "compare_rtf_files",
            "arguments": {
                "production_path": str(TLF_PRIMARY),
                "qc_path": str(TLF_EFFICACY),
                "ignore_whitespace": True,
            },
        }},
    ]
    payload = "\n".join(json.dumps(m) for m in messages) + "\n"
    stdout, stderr = proc.communicate(input=payload.encode(), timeout=30)

    ts_result = None
    for line in stdout.decode().strip().splitlines():
        try:
            resp = json.loads(line)
            if resp.get("id") == 2 and "result" in resp:
                ts_result = json.loads(resp["result"]["content"][0]["text"])
                break
        except (json.JSONDecodeError, KeyError, IndexError):
            continue
    assert ts_result is not None, f"No valid tool response. stderr: {stderr.decode()[:500]}"
    assert ts_result["match"] == py_result["match"]
    assert ts_result["production_length"] == py_result["production_length"]
    assert ts_result["qc_length"] == py_result["qc_length"]
