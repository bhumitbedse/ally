import { describe, expect, it } from 'vitest';
import type { AxeResultsLike } from '@ally/core';
import { buildScanResult } from '../src/payload.ts';

const raw: AxeResultsLike = {
  violations: [
    {
      id: 'image-alt',
      impact: 'critical',
      tags: ['wcag2a', 'wcag111'],
      description: 'Ensure images have alt text',
      help: 'Images must have alternative text',
      helpUrl: 'https://example.com/rules/image-alt',
      nodes: [{ html: '<img src="x.png">', target: ['#logo'] }],
    },
    {
      id: 'label',
      impact: 'serious',
      tags: ['wcag2a', 'wcag412'],
      description: 'Ensure form elements have labels',
      help: 'Form elements must have labels',
      helpUrl: 'https://example.com/rules/label',
      nodes: [{ html: '<input id="email">', target: ['#email'] }],
    },
  ],
};

describe('@ally/extension payload', () => {
  it('builds a canonical scan result with captured source locations', () => {
    const scan = buildScanResult(raw, {
      scanId: 'ext-1',
      pageUrl: 'https://example.com/',
      sources: { '#logo': 'src/Hero.tsx:8:2', '#email': 'src/Form.tsx:14:5' },
    });

    expect(scan.surface).toBe('extension');
    expect(scan.issues).toHaveLength(2);
    expect(scan.issues[0]?.ruleId).toBe('image-alt');
    expect(scan.issues[0]?.source).toEqual({ file: 'src/Hero.tsx', line: 8, column: 2 });
    expect(scan.issues[1]?.source).toEqual({ file: 'src/Form.tsx', line: 14, column: 5 });
    expect(scan.manualChecks.length).toBeGreaterThan(20);
    expect(scan.summary.totalIssues).toBe(2);
    expect(scan.summary.byImpact.critical).toBe(1);
    expect(scan.summary.byImpact.serious).toBe(1);
    expect(scan.pages).toEqual([
      { url: 'https://example.com/', issues: 2, scannedAt: scan.finishedAt },
    ]);
  });

  it('ignores missing or malformed source values', () => {
    const scan = buildScanResult(raw, {
      scanId: 'ext-2',
      pageUrl: 'https://example.com/',
      sources: { '#logo': 'not-a-location' },
    });
    expect(scan.issues[0]?.source).toBeUndefined();
    expect(scan.issues).toHaveLength(2);
  });
});
