import { describe, expect, it } from 'vitest';
import {
  getFixTemplate,
  groupByCriterion,
  groupByImpact,
  groupByPage,
  groupByRule,
  manualChecksFor,
  summarize,
} from '../src/index.js';
import type { Issue } from '../src/types.js';

function issue(overrides: Partial<Issue>): Issue {
  return {
    id: 'id',
    scanId: 'scan',
    ruleId: 'image-alt',
    wcag: ['1.1.1'],
    level: 'A',
    impact: 'critical',
    title: 'Images must have alternative text',
    description: '',
    helpUrl: '',
    selector: '#a',
    html: '<img>',
    failureSummary: '',
    surface: 'cli',
    pageUrl: 'https://example.com/a',
    fingerprint: 'fp',
    status: 'open',
    ...overrides,
  };
}

const issues: Issue[] = [
  issue({ id: '1', fingerprint: '1', ruleId: 'image-alt', wcag: ['1.1.1'], impact: 'critical', pageUrl: 'https://example.com/a' }),
  issue({ id: '2', fingerprint: '2', ruleId: 'label', wcag: ['3.3.2', '4.1.2'], impact: 'serious', pageUrl: 'https://example.com/a' }),
  issue({ id: '3', fingerprint: '3', ruleId: 'label', wcag: ['3.3.2', '4.1.2'], impact: 'moderate', pageUrl: 'https://example.com/b' }),
];

describe('grouping', () => {
  it('groups by criterion, duplicating multi-criterion issues and sorting by count', () => {
    const groups = groupByCriterion(issues);
    expect(groups.map((g) => [g.criterion, g.count])).toEqual([
      ['3.3.2', 2],
      ['4.1.2', 2],
      ['1.1.1', 1],
    ]);
    expect(groups[0]!.name).toBe('Labels or Instructions');
  });

  it('groups by impact, page, and rule', () => {
    const byImpact = groupByImpact(issues);
    expect(byImpact.critical).toHaveLength(1);
    expect(byImpact.moderate).toHaveLength(1);
    expect(byImpact.minor).toHaveLength(0);

    const byPage = groupByPage(issues);
    expect(byPage['https://example.com/a']).toHaveLength(2);
    expect(byPage['https://example.com/b']).toHaveLength(1);

    const byRule = groupByRule(issues);
    expect(byRule[0]!.ruleId).toBe('label');
    expect(byRule[0]!.count).toBe(2);
  });
});

describe('summarize', () => {
  it('computes totals per impact, criterion, and page', () => {
    const summary = summarize(issues, manualChecksFor(issues));
    expect(summary.totalIssues).toBe(3);
    expect(summary.byImpact).toEqual({ critical: 1, serious: 1, moderate: 1, minor: 0 });
    expect(summary.byCriterion['3.3.2']).toBe(2);
    expect(summary.byPage['https://example.com/a']).toBe(2);
    expect(summary.manualChecks).toBeGreaterThan(20);
  });
});

describe('fix templates and manual checklist', () => {
  it('provides guided fixes for common rules and undefined for unknown rules', () => {
    const fix = getFixTemplate('image-alt');
    expect(fix?.codeAfter).toContain('alt=');
    expect(getFixTemplate('does-not-exist')).toBeUndefined();
  });

  it('produces manual checklist items mapped to WCAG levels', () => {
    const checks = manualChecksFor(issues);
    const captions = checks.find((c) => c.criterion === '1.2.2');
    expect(captions?.status).toBe('manual-required');
    expect(captions?.level).toBe('A');
    expect(checks.every((c) => c.prompt.length > 10)).toBe(true);
  });
});
