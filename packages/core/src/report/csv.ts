import { formatSourceLocation } from '../source.ts';
import type { ScanResult } from '../types.ts';

function csvCell(value: string | number | undefined): string {
  let text = value === undefined ? '' : String(value);
  if (/^[=+\-@]/.test(text)) text = `'${text}`;
  if (/[",\r\n]/.test(text)) text = `"${text.replaceAll('"', '""')}"`;
  return text;
}

export function renderCsvReport(scan: ScanResult): string {
  const header = [
    'scanId',
    'severity',
    'ruleId',
    'title',
    'wcag',
    'level',
    'pageUrl',
    'selector',
    'source',
    'helpUrl',
  ];
  const rows = scan.issues.map((issue) => [
    scan.scanId,
    issue.impact,
    issue.ruleId,
    issue.title,
    issue.wcag.join(' '),
    issue.level,
    issue.pageUrl,
    issue.selector,
    issue.source ? formatSourceLocation(issue.source) : '',
    issue.helpUrl,
  ]);
  return `${[header, ...rows].map((row) => row.map(csvCell).join(',')).join('\n')}\n`;
}
