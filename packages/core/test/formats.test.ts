import { describe, expect, it } from 'vitest';
import { renderCsvReport } from '../src/report/csv.ts';
import { renderJunitReport } from '../src/report/junit.ts';
import { renderSarifReport } from '../src/report/sarif.ts';
import type { Issue, ManualCheck, ScanResult } from '../src/types.ts';

const baseIssue: Issue = {
  id: 'fp-critical',
  scanId: 'scan-fmt',
  ruleId: 'image-alt',
  wcag: ['1.1.1'],
  level: 'A',
  impact: 'critical',
  title: 'Images, "must" have alt',
  description: 'Ensure <img> has alt text',
  helpUrl: 'https://example.com/image-alt',
  selector: 'img.logo',
  html: '<img src="logo.png">',
  failureSummary: 'Element <img> has no alt',
  surface: 'sdk',
  pageUrl: 'https://example.com/?a=1&b=2',
  fingerprint: 'fp-critical',
  status: 'open',
  source: { file: 'src/Hero.tsx', line: 12, column: 4 },
};

const moderateIssue: Issue = {
  ...baseIssue,
  id: 'fp-moderate',
  ruleId: 'region',
  wcag: ['1.3.1'],
  level: 'A',
  impact: 'moderate',
  title: 'Page content should be in landmarks',
  fingerprint: 'fp-moderate',
  source: undefined,
};

const minorIssue: Issue = {
  ...baseIssue,
  id: 'fp-minor',
  ruleId: 'empty-heading',
  wcag: ['2.4.6'],
  level: 'AA',
  impact: 'minor',
  title: '=SUM(A1:A2)',
  fingerprint: 'fp-minor',
  source: undefined,
};

const manualChecks: ManualCheck[] = [
  {
    criterion: '1.4.3',
    name: 'Contrast (Minimum)',
    level: 'AA',
    prompt: 'Check contrast manually',
    status: 'manual-required',
  },
];

const scan: ScanResult = {
  scanId: 'scan-fmt',
  surface: 'sdk',
  startedAt: '2026-12-20T00:00:00.000Z',
  finishedAt: '2026-12-20T00:00:01.000Z',
  pages: [{ url: baseIssue.pageUrl, issues: 3, scannedAt: '2026-12-20T00:00:01.000Z' }],
  issues: [baseIssue, moderateIssue, minorIssue],
  manualChecks,
  summary: {
    totalIssues: 3,
    byImpact: { critical: 1, serious: 0, moderate: 1, minor: 1 },
    byCriterion: { '1.1.1': 1, '1.3.1': 1, '2.4.6': 1 },
    byPage: { [baseIssue.pageUrl]: 3 },
    manualChecks: 1,
  },
};

describe('renderSarifReport', () => {
  it('maps impacts to SARIF levels, rules, sources, and locations', () => {
    const sarif = JSON.parse(renderSarifReport(scan));
    expect(sarif.version).toBe('2.1.0');
    const run = sarif.runs[0];
    expect(run.tool.driver.name).toBe('Ally');
    expect(run.tool.driver.rules).toHaveLength(3);
    expect(run.results[0]).toMatchObject({
      ruleId: 'image-alt',
      ruleIndex: 0,
      level: 'error',
      partialFingerprints: { allyFingerprint: 'fp-critical' },
      properties: {
        impact: 'critical',
        selector: 'img.logo',
        source: { file: 'src/Hero.tsx', line: 12, column: 4 },
      },
      locations: [
        {
          physicalLocation: {
            artifactLocation: { uri: 'https://example.com/?a=1&b=2' },
            region: { snippet: { text: '<img src="logo.png">' } },
          },
        },
      ],
    });
    expect(run.results[1].level).toBe('warning');
    expect(run.results[2].level).toBe('note');
    expect(run.results[2].properties.source).toBeUndefined();
  });
});

describe('renderJunitReport', () => {
  it('emits failures for critical/serious, passes others, and skips manual checks', () => {
    const xml = renderJunitReport(scan);
    expect(xml).toContain('<?xml version="1.0" encoding="UTF-8"?>');
    expect(xml).toContain(
      '<testsuites name="Ally Accessibility" tests="4" failures="1" skipped="1">',
    );
    expect(xml).toContain('<failure message="Images, &quot;must&quot; have alt (critical)"');
    expect(xml).toContain('Source: src/Hero.tsx:12:4');
    expect(xml).toContain('&lt;img src=&quot;logo.png&quot;&gt;');
    expect(xml).toContain('<system-out>Page content should be in landmarks (moderate)</system-out>');
    expect(xml).toContain('<skipped message="Manual review required"/>');
    expect(xml).not.toContain('<img src="logo.png">');
  });

  it('maps manual pass, fail, and manual-required states with counts', () => {
    const manualScan: ScanResult = {
      ...scan,
      manualChecks: [
        {
          criterion: '1.4.3',
          name: 'Contrast (Minimum)',
          level: 'AA',
          prompt: 'Check contrast manually',
          status: 'pass',
        },
        {
          criterion: '1.4.4',
          name: 'Resize Text',
          level: 'AA',
          prompt: 'Check zoom',
          status: 'fail',
          notes: 'Text clips at <200%> "zoom"',
          reviewer: 'Ada & Co',
        },
        {
          criterion: '2.2.1',
          name: 'Timing Adjustable',
          level: 'A',
          prompt: 'Check time limits',
          status: 'manual-required',
        },
      ],
      summary: { ...scan.summary, manualChecks: 3 },
    };
    const xml = renderJunitReport(manualScan);
    expect(xml).toContain('<testsuites name="Ally Accessibility" tests="6" failures="2" skipped="1">');
    expect(xml).toContain('<failure message="Manual check failed: Resize Text" type="1.4.4">');
    expect(xml).toContain('Notes: Text clips at &lt;200%&gt; &quot;zoom&quot;');
    expect(xml).toContain('Reviewer: Ada &amp; Co');
    expect(xml).toContain('<skipped message="Manual review required"/>');
    expect(xml).not.toContain('Manual check failed: Contrast (Minimum)');
    expect(xml).not.toContain('<200%>');
  });
});

describe('renderCsvReport', () => {
  it('writes a header, escapes CSV delimiters, and neutralizes formula prefixes', () => {
    const csv = renderCsvReport(scan);
    const lines = csv.trimEnd().split('\n');
    expect(lines[0]).toBe(
      'scanId,severity,ruleId,title,wcag,level,pageUrl,selector,source,helpUrl',
    );
    expect(lines[1]).toContain('"Images, ""must"" have alt"');
    expect(lines[1]).toContain('src/Hero.tsx:12:4');
    expect(lines[3]).toContain("'=SUM(A1:A2)");
    expect(lines).toHaveLength(4);
  });
});
