import { describe, expect, it } from 'vitest';
import {
  formatSourceLocation,
  normalizeAxeResults,
  parseSourceLocation,
} from '../src/index.ts';

describe('source location helpers', () => {
  it('parses file:line and file:line:column, including paths with colons', () => {
    expect(parseSourceLocation('src/App.tsx:12:5')).toEqual({
      file: 'src/App.tsx',
      line: 12,
      column: 5,
    });
    expect(parseSourceLocation('src/App.tsx:12')).toEqual({ file: 'src/App.tsx', line: 12 });
    expect(parseSourceLocation('C:\\app\\Hero.tsx:8:2')).toEqual({
      file: 'C:\\app\\Hero.tsx',
      line: 8,
      column: 2,
    });
    expect(parseSourceLocation('not a location')).toBeUndefined();
    expect(parseSourceLocation('src/App.tsx:0:0')).toBeUndefined();
  });

  it('formats source locations and attaches them during normalization', () => {
    expect(formatSourceLocation({ file: 'a.tsx', line: 3, column: 9 })).toBe('a.tsx:3:9');
    expect(formatSourceLocation({ file: 'a.tsx', line: 3 })).toBe('a.tsx:3');

    const issues = normalizeAxeResults(
      {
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
        ],
      },
      {
        scanId: 'scan-source',
        surface: 'sdk',
        pageUrl: 'https://example.com/',
        sourceForNode: () => ({ file: 'src/Hero.tsx', line: 20, column: 4 }),
      },
    );
    expect(issues[0]?.source).toEqual({ file: 'src/Hero.tsx', line: 20, column: 4 });
  });
});
