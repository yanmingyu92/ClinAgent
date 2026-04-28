"""Python helpers mirroring mcp-servers/rtf-comparator and parsing SKILL.md templates."""

import re
from pathlib import Path


def rtf_to_text(rtf: str) -> str:
    """Mirror rtfToText from rtf-comparator/src/index.ts lines 112-122."""
    text = rtf
    text = re.sub(r'\\par[d]?', '\n', text)
    text = re.sub(r'\{\\[^{}]+\}', '', text)
    text = re.sub(r'\\[a-z]+\d* ?', '', text, flags=re.IGNORECASE)
    text = re.sub(r'[{}]', '', text)
    text = text.replace('\r\n', '\n')
    text = re.sub(r'\n{3,}', '\n\n', text)
    return text.strip()


def rtf_compare(a: Path, b: Path, ignore_whitespace: bool = True) -> dict:
    """Mirror compareRtfFiles; same key names for P1 parity."""
    prod_text = rtf_to_text(a.read_text(encoding='utf-8'))
    qc_text = rtf_to_text(b.read_text(encoding='utf-8'))
    if ignore_whitespace:
        prod_text = re.sub(r'\s+', ' ', prod_text).strip()
        qc_text = re.sub(r'\s+', ' ', qc_text).strip()
    return {
        "match": prod_text == qc_text,
        "production_length": len(prod_text),
        "qc_length": len(qc_text),
    }


def _parse_tree_block(text: str, heading: str) -> set[str]:
    """Extract paths from tree-structured code block under *heading*."""
    lines = text.splitlines()
    hline = next((i for i, l in enumerate(lines) if heading in l), None)
    if hline is None:
        return set()
    code_start = next(
        (i + 1 for i in range(hline + 1, len(lines)) if lines[i].strip().startswith('```')),
        None,
    )
    if code_start is None:
        return set()
    code_lines, in_block = [], True
    for i in range(code_start, len(lines)):
        if lines[i].strip().startswith('```'):
            break
        code_lines.append(lines[i])
    paths: set[str] = set()
    parents: list[tuple[int, str]] = []
    for line in code_lines:
        line = re.sub(r'#.*$', '', re.sub(r'\s+\(.*$', '', line)).rstrip()
        m = re.search(r'[├└]── ', line)
        if m is None:
            continue
        depth, name = m.start() // 4, line[m.end():].strip()
        if not name:
            continue
        parents = [p for p in parents if p[0] < depth]
        prefix = '/'.join(p[1] for p in parents)
        paths.add((prefix + '/' + name) if prefix else name)
        if name.endswith('/'):
            parents.append((depth, name.rstrip('/')))
    return paths


def parse_folder_template(skill_md: Path) -> set[str]:
    """Extract dirs from study-setup SKILL.md Step 2 code block."""
    return _parse_tree_block(skill_md.read_text(encoding='utf-8'),
                             '### Step 2: Create Directory Structure')


def parse_esub_skeleton(skill_md: Path) -> set[str]:
    """Extract dirs from esub-packager SKILL.md Step 1 code block."""
    return _parse_tree_block(skill_md.read_text(encoding='utf-8'),
                             '### Step 1: Create eSub Folder Structure')
