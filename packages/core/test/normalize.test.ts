import { describe, expect, it } from 'vitest';
import {
  criteriaFromTags,
  createFingerprint,
  levelForCriteria,
  normalizeAxeResults,
  selectorFromTarget,
} from '../src/index.js';
import type { AxeResultsLike } from '../src/types.js';

const fixture: AxeResultsLike = {
  violations: [
    {
      id: 'image-alt',
      impact: 'critical',
      tags: ['cat.text-alternatives', 'wcag2a', 'wcag111', 'wcag22a'],
      description: 'Ensure <img> elements have alternate text',
      help: 'Images must have alternative text',
      helpUrl: 'https://dequeuniversity.com/rules/axe/4.14/image-alt',
      nodes: [
        {
          html: '<img src="logo.png">',
          target: ['#logo'],
          failureSummary: 'Fix any of the following: Element does not have an alt attribute',
        },
        {
          html: '<img src="hero.png">',
          target: ['main', 'img.hero'],
          failureSummary: 'Fix any of the following: Element does not have an alt attribute',
        },
      ],
    },
  ],
};

const ctx = {
  scanId: 'scan-1',
  projectId: 'proj-1',
  surface: 'cli' as const,
  pageUrl: 'https://example.com/',
};

describe('wcag tag parsing', () => {
  it('parses numeric criterion tags including multi-digit criteria', () => {
    expect(criteriaFromTags(['wcag2a', 'wcag111', 'wcag1412', 'best-practice'])).toEqual([
      '1.1.1',
      '1.4.12',
    ]);
  });

  it('derives the most severe conformance level from criteria', () => {
    expect(levelForCriteria(['1.4.3'])).toBe('AA');
    expect(levelForCriteria(['1.4.3', '1.1.1'])).toBe('A');
    expect(levelForCriteria([])).toBe('unknown');
  });
});

describe('selector and fingerprint', () => {
  it('flattens nested axe targets and normalizes whitespace', () => {
    expect(selectorFromTarget([['#main   > a'], ['img']])).toBe('#main > a >> img');
    expect(selectorFromTarget([])).toBe('unknown');
  });

  it('produces a stable fingerprint and changes with rule, selector, or page', () => {
    const a = createFingerprint('image-alt', '#logo', 'https://example.com/');
    const b = createFingerprint('image-alt', '#logo', 'https://example.com/');
    expect(a).toBe(b);
    expect(a).not.toBe(createFingerprint('label', '#logo', 'https://example.com/'));
    expect(a).not.toBe(createFingerprint('image-alt', '#hero', 'https://example.com/'));
    expect(a).not.toBe(createFingerprint('image-alt', '#logo', 'https://example.com/about'));
  });
});

describe('normalizeAxeResults', () => {
  it('normalizes each violation node into a canonical issue', () => {
    const issues = normalizeAxeResults(fixture, ctx);
    expect(issues).toHaveLength(2);

    const first = issues[0]!;
    expect(first.ruleId).toBe('image-alt');
    expect(first.wcag).toEqual(['1.1.1']);
    expect(first.level).toBe('A');
    expect(first.impact).toBe('critical');
    expect(first.selector).toBe('#logo');
    expect(first.html).toBe('<img src="logo.png">');
    expect(first.title).toBe('Images must have alternative text');
    expect(first.surface).toBe('cli');
    expect(first.pageUrl).toBe('https://example.com/');
    expect(first.scanId).toBe('scan-1');
    expect(first.projectId).toBe('proj-1');
    expect(first.status).toBe('open');
    expect(first.id).toBe(first.fingerprint);

    const second = issues[1]!;
    expect(second.selector).toBe('main >> img.hero');
    expect(second.fingerprint).not.toBe(first.fingerprint);
  });

  it('disambiguates identical fingerprints within one scan', () => {
    const dup: AxeResultsLike = {
      violations: [
        {
          ...fixture.violations[0]!,
          nodes: [
            { html: '<img src="a.png">', target: ['img'] },
            { html: '<img src="b.png">', target: ['img'] },
          ],
        },
      ],
    };
    const issues = normalizeAxeResults(dup, ctx);
    expect(issues[0]!.fingerprint).toBe(issues[1]!.fingerprint);
    expect(issues[0]!.id).not.toBe(issues[1]!.id);
    expect(issues[1]!.id).toBe(`${issues[0]!.fingerprint}-2`);
  });

  it('returns an empty list when there are no violations', () => {
    expect(normalizeAxeResults({ violations: [] }, ctx)).toEqual([]);
  });
});
