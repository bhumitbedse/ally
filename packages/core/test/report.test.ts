import { describe, expect, it } from 'vitest';
import { manualChecksFor, summarize } from '../src/index.js';
import { escapeHtml, renderHtmlReport } from '../src/report/html.js';
import { renderJsonReport } from '../src/report/json.js';
import type { Issue, ScanResult } from '../src/types.js';

const issue: Issue = {
  id: 'fp1',
  scanId: 'scan-42',
  ruleId: 'image-alt',
  wcag: ['1.1.1'],
  level: 'A',
  impact: 'critical',
  title: 'Images must have alternative text',
  description: 'Ensure <img> elements have alternate text',
  helpUrl: 'https://dequeuniversity.com/rules/axe/4.14/image-alt',
  selector: 'img[src="x"]',
  html: '<img src="x"><script>alert(1)</script>',
  failureSummary: 'Element does not have an alt attribute',
  surface: 'cli',
  pageUrl: 'https://example.com/?a=1&b="2"',
  fingerprint: 'fp1',
  status: 'open',
};

const scan: ScanResult = (() => {
  const manualChecks = manualChecksFor([issue]);
  return {
    scanId: 'scan-42',
    surface: 'cli',
    startedAt: '2026-12-20T00:00:00.000Z',
    finishedAt: '2026-12-20T00:00:01.000Z',
    pages: [{ url: issue.pageUrl, issues: 1, scannedAt: '2026-12-20T00:00:01.000Z' }],
    issues: [issue],
    manualChecks,
    summary: summarize([issue], manualChecks),
  };
})();

describe('renderJsonReport', () => {
  it('serializes the canonical scan', () => {
    expect(JSON.parse(renderJsonReport(scan))).toEqual(scan);
  });
});

describe('renderHtmlReport', () => {
  const html = renderHtmlReport(scan);

  it('contains summary, filters, guided fix, and manual checklist', () => {
    expect(html).toContain('Accessibility report');
    expect(html).toContain('id="filter-severity"');
    expect(html).toContain('id="filter-criterion"');
    expect(html).toContain('id="filter-page"');
    expect(html).toContain('Guided fix');
    expect(html).toContain('Manual checks');
    expect(html).toContain('Images must have alternative text');
    expect(html).toContain('Level A');
    expect(html).toContain('WCAG 1.1.1 Non-text Content');
  });

  it('escapes untrusted issue html and attribute values', () => {
    expect(html).not.toContain('<script>alert(1)</script>');
    expect(html).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');
    expect(html).toContain('data-page="https://example.com/?a=1&amp;b=&quot;2&quot;"');
    expect(escapeHtml(`<a href="x">'&`)) .toBe('&lt;a href=&quot;x&quot;&gt;&#39;&amp;');
  });

  it('renders stale-free content without external network requests', () => {
    expect(html).not.toMatch(/<script[^>]+src=/);
    expect(html).not.toMatch(/<link[^>]+href=/);
  });

  it('renders persisted manual annotations with status badges and escaped text', () => {
    const annotated = {
      ...scan,
      manualChecks: scan.manualChecks.map((check, index) =>
        index === 0
          ? {
              ...check,
              status: 'pass' as const,
              notes: '<b>Looks good</b>',
              reviewer: 'Ada & Co',
              updatedAt: '2026-12-20T10:15:00.000Z',
            }
          : check,
      ),
    };
    const annotatedHtml = renderHtmlReport(annotated);
    expect(annotatedHtml).toContain('manual-status-pass');
    expect(annotatedHtml).toContain('&lt;b&gt;Looks good&lt;/b&gt;');
    expect(annotatedHtml).toContain('Ada &amp; Co');
    expect(annotatedHtml).toContain('2026-12-20T10:15:00.000Z');
    expect(annotatedHtml).not.toContain('not saved');
    expect(annotatedHtml).not.toContain('<b>Looks good</b>');
  });
});
