import { formatSourceLocation } from '../source.ts';
import type { Issue, ScanResult } from '../types.ts';

export function escapeXml(value: string): string {
  return value
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;');
}

function isFailure(issue: Issue): boolean {
  return issue.impact === 'critical' || issue.impact === 'serious';
}

export function renderJunitReport(scan: ScanResult): string {
  const tests = scan.issues.length + scan.manualChecks.length;
  const failedIssues = scan.issues.filter(isFailure);
  const failedManual = scan.manualChecks.filter((check) => check.status === 'fail');
  const skippedManual = scan.manualChecks.filter((check) => check.status === 'manual-required');
  const failureCount = failedIssues.length + failedManual.length;
  const skipped = skippedManual.length;
  const lines: string[] = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    `<testsuites name="Ally Accessibility" tests="${tests}" failures="${failureCount}" skipped="${skipped}">`,
    `  <testsuite name="${escapeXml(scan.scanId)}" tests="${tests}" failures="${failureCount}" skipped="${skipped}" timestamp="${escapeXml(scan.finishedAt)}">`,
  ];

  for (const issue of scan.issues) {
    const name = escapeXml(`${issue.ruleId} ${issue.pageUrl}`);
    lines.push(`    <testcase classname="${escapeXml(issue.ruleId)}" name="${name}" time="0">`);
    if (isFailure(issue)) {
      const details = [
        `Selector: ${issue.selector}`,
        `Element: ${issue.html}`,
        issue.failureSummary,
        ...(issue.source ? [`Source: ${formatSourceLocation(issue.source)}`] : []),
      ]
        .filter(Boolean)
        .join('\n');
      lines.push(
        `      <failure message="${escapeXml(`${issue.title} (${issue.impact})`)}" type="${escapeXml(issue.ruleId)}">${escapeXml(details)}</failure>`,
      );
    } else {
      lines.push(
        `      <system-out>${escapeXml(`${issue.title} (${issue.impact})`)}</system-out>`,
      );
    }
    lines.push('    </testcase>');
  }

  for (const check of scan.manualChecks) {
    lines.push(
      `    <testcase classname="manual" name="${escapeXml(`${check.criterion} ${check.name}`)}" time="0">`,
    );
    if (check.status === 'fail') {
      const details = [
        check.prompt,
        check.notes ? `Notes: ${check.notes}` : '',
        check.reviewer ? `Reviewer: ${check.reviewer}` : '',
      ]
        .filter(Boolean)
        .join('\n');
      lines.push(
        `      <failure message="${escapeXml(`Manual check failed: ${check.name}`)}" type="${escapeXml(check.criterion)}">${escapeXml(details)}</failure>`,
      );
    } else if (check.status === 'manual-required') {
      lines.push('      <skipped message="Manual review required"/>');
    }
    lines.push('    </testcase>');
  }

  lines.push('  </testsuite>');
  lines.push('</testsuites>');
  return `${lines.join('\n')}\n`;
}
