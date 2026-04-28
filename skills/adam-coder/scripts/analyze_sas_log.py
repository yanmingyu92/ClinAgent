#!/usr/bin/env python3
"""
SK-005: SAS Log Analyzer

Analyzes SAS log files and provides structured results for automated review.
Integrates with the standard folder structure:
  - outlog/  : Log files (.log, .html)
  - outlist/ : Listing files (.lst) and generated code (*gen.sas)
  - dataanalysis/ : Output datasets (.sas7bdat)

Usage:
    python analyze_sas_log.py --log path/to/program.log
    python analyze_sas_log.py --log path/to/program.log --output json
    python analyze_sas_log.py --directory path/to/outlog/ --batch
"""

import argparse
import re
import json
import sys
from pathlib import Path
from dataclasses import dataclass, asdict
from typing import List, Optional, Dict
from datetime import datetime


@dataclass
class LogIssue:
    """Represents an issue found in the log."""
    severity: str  # ERROR, WARNING, NOTE
    line_number: int
    message: str
    context: List[str]
    category: str  # syntax, data, macro, merge, etc.
    recommendation: str = ""


@dataclass
class DatasetInfo:
    """Information about datasets created/read."""
    name: str
    observations: int
    variables: int
    action: str  # created, read, deleted


@dataclass
class LogSummary:
    """Summary of log analysis results."""
    program: str
    log_file: str
    status: str  # CLEAN, WARNING, ERROR
    error_count: int
    warning_count: int
    note_count: int
    datasets_created: List[DatasetInfo]
    datasets_read: List[DatasetInfo]
    issues: List[LogIssue]
    runtime_seconds: Optional[float]
    analysis_timestamp: str


# Patterns for log analysis
PATTERNS = {
    'error': re.compile(r'^ERROR[:\s]', re.IGNORECASE),
    'warning': re.compile(r'^WARNING[:\s]', re.IGNORECASE),
    'note': re.compile(r'^NOTE[:\s]', re.IGNORECASE),
    'dataset_created': re.compile(
        r'NOTE: The data set (\S+) has (\d+) observations? and (\d+) variables?',
        re.IGNORECASE
    ),
    'dataset_read': re.compile(
        r'NOTE: There were (\d+) observations? read from the data set (\S+)',
        re.IGNORECASE
    ),
    'real_time': re.compile(r'real time\s+(\d+[:\d.]+)\s*(?:seconds?)?', re.IGNORECASE),
    'unresolved_macro': re.compile(r'symbolic reference (\w+) not resolved', re.IGNORECASE),
    'variable_not_found': re.compile(r'Variable (\w+) (?:is )?not found', re.IGNORECASE),
    'dataset_not_exist': re.compile(r'File (\S+) does not exist', re.IGNORECASE),
    'merge_repeats': re.compile(r'MERGE statement has more than one', re.IGNORECASE),
    'uninitialized': re.compile(r'Variable (\w+) is uninitialized', re.IGNORECASE),
    'invalid_data': re.compile(r'Invalid (?:data|argument)', re.IGNORECASE),
    'conversion': re.compile(r'(?:numeric|character) values? (?:have been|converted)', re.IGNORECASE),
}


def categorize_issue(message: str) -> tuple:
    """Categorize an issue and provide recommendation."""
    msg_lower = message.lower()
    
    if PATTERNS['unresolved_macro'].search(message):
        match = PATTERNS['unresolved_macro'].search(message)
        var = match.group(1) if match else 'unknown'
        return ('macro', f'Define macro variable &{var} before use or check spelling')
    
    if PATTERNS['variable_not_found'].search(message):
        match = PATTERNS['variable_not_found'].search(message)
        var = match.group(1) if match else 'unknown'
        return ('data', f'Verify variable {var} exists in input dataset')
    
    if PATTERNS['dataset_not_exist'].search(message):
        match = PATTERNS['dataset_not_exist'].search(message)
        ds = match.group(1) if match else 'unknown'
        return ('data', f'Check if previous step created dataset {ds}')
    
    if PATTERNS['merge_repeats'].search(message):
        return ('merge', 'Verify BY variables are unique in both datasets')
    
    if PATTERNS['uninitialized'].search(message):
        match = PATTERNS['uninitialized'].search(message)
        var = match.group(1) if match else 'unknown'
        return ('data', f'Initialize variable {var} or check data source')
    
    if PATTERNS['invalid_data'].search(message):
        return ('data', 'Check input data for invalid values')
    
    if PATTERNS['conversion'].search(message):
        return ('conversion', 'Verify variable types match between operations')
    
    if 'syntax' in msg_lower:
        return ('syntax', 'Review SAS syntax near this line')
    
    return ('general', 'Review the issue and context')


def parse_runtime(time_str: str) -> float:
    """Parse SAS runtime string to seconds."""
    try:
        if ':' in time_str:
            parts = time_str.split(':')
            if len(parts) == 2:
                return float(parts[0]) * 60 + float(parts[1])
            elif len(parts) == 3:
                return float(parts[0]) * 3600 + float(parts[1]) * 60 + float(parts[2])
        return float(time_str)
    except:
        return 0.0


def analyze_log(log_path: str, context_lines: int = 3) -> LogSummary:
    """Analyze a SAS log file and return structured results."""
    log_file = Path(log_path)
    if not log_file.exists():
        raise FileNotFoundError(f"Log file not found: {log_path}")
    
    with open(log_file, 'r', encoding='latin1', errors='replace') as f:
        lines = f.readlines()
    
    issues = []
    datasets_created = []
    datasets_read = []
    error_count = 0
    warning_count = 0
    note_count = 0
    runtime = None
    
    for i, line in enumerate(lines):
        line_stripped = line.strip()
        line_num = i + 1
        
        # Count errors/warnings/notes
        if PATTERNS['error'].match(line_stripped):
            error_count += 1
            category, recommendation = categorize_issue(line_stripped)
            context = [l.strip() for l in lines[max(0,i-context_lines):i+context_lines+1]]
            issues.append(LogIssue(
                severity='ERROR',
                line_number=line_num,
                message=line_stripped,
                context=context,
                category=category,
                recommendation=recommendation
            ))
        
        elif PATTERNS['warning'].match(line_stripped):
            warning_count += 1
            # Only track significant warnings
            if any(p.search(line_stripped) for p in [
                PATTERNS['unresolved_macro'],
                PATTERNS['merge_repeats'],
                PATTERNS['uninitialized']
            ]):
                category, recommendation = categorize_issue(line_stripped)
                context = [l.strip() for l in lines[max(0,i-context_lines):i+context_lines+1]]
                issues.append(LogIssue(
                    severity='WARNING',
                    line_number=line_num,
                    message=line_stripped,
                    context=context,
                    category=category,
                    recommendation=recommendation
                ))

        elif PATTERNS['note'].match(line_stripped):
            note_count += 1

        # Track datasets
        match = PATTERNS['dataset_created'].search(line_stripped)
        if match:
            datasets_created.append(DatasetInfo(
                name=match.group(1),
                observations=int(match.group(2)),
                variables=int(match.group(3)),
                action='created'
            ))

        match = PATTERNS['dataset_read'].search(line_stripped)
        if match:
            datasets_read.append(DatasetInfo(
                name=match.group(2),
                observations=int(match.group(1)),
                variables=0,
                action='read'
            ))

        # Track runtime
        match = PATTERNS['real_time'].search(line_stripped)
        if match and 'SAS System used' in ''.join(lines[max(0,i-3):i+1]):
            runtime = parse_runtime(match.group(1))

    # Filter out benign logchecker errors
    real_issues = []
    for issue in issues:
        msg = issue.message.lower()
        # Skip logchecker "file in use" errors
        if 'file is in use' in msg and 'log' in msg:
            error_count -= 1
            continue
        # Skip summary error line
        if 'errors printed on page' in msg:
            error_count -= 1
            continue
        real_issues.append(issue)
    issues = real_issues

    # Determine status after filtering benign errors
    if error_count > 0:
        status = 'ERROR'
    elif warning_count > 0:
        status = 'WARNING'
    else:
        status = 'CLEAN'

    # Separate permanent vs work datasets, prioritize permanent
    permanent_datasets = [d for d in datasets_created if not d.name.upper().startswith('WORK.')]
    work_datasets = [d for d in datasets_created if d.name.upper().startswith('WORK.')]

    # Reorder: permanent first, then work (most recent ones)
    datasets_created = permanent_datasets + work_datasets[-5:] if work_datasets else permanent_datasets

    return LogSummary(
        program=log_file.stem,
        log_file=str(log_file),
        status=status,
        error_count=error_count,
        warning_count=warning_count,
        note_count=note_count,
        datasets_created=datasets_created,
        datasets_read=datasets_read,
        issues=issues,
        runtime_seconds=runtime,
        analysis_timestamp=datetime.now().isoformat()
    )


def get_related_files(log_path: str) -> Dict[str, Optional[str]]:
    """Get related output files based on standard folder structure."""
    log_file = Path(log_path)
    program_name = log_file.stem

    # Standard structure: outlog/ is sibling to outlist/, dataanalysis/
    base_dir = log_file.parent.parent

    related = {
        'log': str(log_file) if log_file.exists() else None,
        'html_log': None,
        'listing': None,
        'generated_code': None,
        'dataset': None
    }

    # Check for HTML log
    html_log = log_file.with_suffix('.html')
    if html_log.exists():
        related['html_log'] = str(html_log)

    # Check outlist folder
    outlist = base_dir / 'outlist'
    if outlist.exists():
        lst = outlist / f'{program_name}.lst'
        if lst.exists():
            related['listing'] = str(lst)
        gen = outlist / f'{program_name}gen.sas'
        if gen.exists():
            related['generated_code'] = str(gen)

    # Check dataanalysis folder
    dataanalysis = base_dir / 'dataanalysis'
    if dataanalysis.exists():
        ds = dataanalysis / f'{program_name}.sas7bdat'
        if ds.exists():
            related['dataset'] = str(ds)

    return related


def print_summary(summary: LogSummary, related: Dict[str, str], verbose: bool = False):
    """Print human-readable summary."""
    status_emoji = {'CLEAN': '✅', 'WARNING': '⚠️', 'ERROR': '❌'}

    print('=' * 70)
    print(f'SAS LOG ANALYSIS: {summary.program.upper()}')
    print('=' * 70)
    print(f'Status: {status_emoji.get(summary.status, "?")} {summary.status}')
    print(f'Errors: {summary.error_count} | Warnings: {summary.warning_count} | Notes: {summary.note_count}')
    if summary.runtime_seconds:
        print(f'Runtime: {summary.runtime_seconds:.2f} seconds')

    print('\n' + '-' * 70)
    print('OUTPUT FILES:')
    print('-' * 70)
    for key, path in related.items():
        status = '✓' if path else '✗'
        print(f'  [{status}] {key}: {path or "not found"}')

    if summary.datasets_created:
        print('\n' + '-' * 70)
        print('DATASETS CREATED:')
        print('-' * 70)
        # Show permanent datasets first
        permanent = [d for d in summary.datasets_created if not d.name.upper().startswith('WORK.')]
        work = [d for d in summary.datasets_created if d.name.upper().startswith('WORK.')]

        for ds in permanent:
            print(f'  ★ {ds.name}: {ds.observations} obs, {ds.variables} vars')
        if work and verbose:
            print('  --- Work datasets (temporary) ---')
            for ds in work[-3:]:  # Last 3 work datasets
                print(f'    {ds.name}: {ds.observations} obs, {ds.variables} vars')

    if summary.issues:
        print('\n' + '-' * 70)
        print(f'ISSUES ({len(summary.issues)}):')
        print('-' * 70)
        for issue in summary.issues[:10]:  # First 10
            print(f'\n  [{issue.severity}] Line {issue.line_number}: {issue.category}')
            print(f'  Message: {issue.message[:100]}...' if len(issue.message) > 100 else f'  Message: {issue.message}')
            print(f'  Fix: {issue.recommendation}')
        if len(summary.issues) > 10:
            print(f'\n  ... and {len(summary.issues) - 10} more issues')

    print('\n' + '=' * 70)


def main():
    parser = argparse.ArgumentParser(description='Analyze SAS log files')
    parser.add_argument('--log', required=True, help='Path to log file')
    parser.add_argument('--output', choices=['text', 'json'], default='text')
    parser.add_argument('--verbose', action='store_true', help='Show detailed output')
    args = parser.parse_args()

    try:
        summary = analyze_log(args.log)
        related = get_related_files(args.log)

        if args.output == 'json':
            result = {
                'summary': asdict(summary),
                'related_files': related
            }
            # Convert dataclass objects in lists
            result['summary']['datasets_created'] = [asdict(d) for d in summary.datasets_created]
            result['summary']['datasets_read'] = [asdict(d) for d in summary.datasets_read]
            result['summary']['issues'] = [asdict(i) for i in summary.issues]
            print(json.dumps(result, indent=2))
        else:
            print_summary(summary, related, args.verbose)

        return 0 if summary.status != 'ERROR' else 1

    except Exception as e:
        print(f'Error analyzing log: {e}')
        return 1


if __name__ == '__main__':
    sys.exit(main())

