import { describe, expect, it } from 'vitest';
import { CliUsageError, parseArgs } from '../src/args.js';

describe('parseArgs', () => {
  it('defaults to scanning the current directory', () => {
    expect(parseArgs(['scan'])).toMatchObject({
      command: 'scan',
      paths: ['.'],
      out: 'ally-report',
      formats: ['html', 'json'],
      failOnIssues: true,
    });
  });

  it('parses paths and options', () => {
    const args = parseArgs(['scan', 'src', 'pages', '--out', 'out', '--format', 'html', '--no-fail']);
    expect(args.paths).toEqual(['src', 'pages']);
    expect(args.out).toBe('out');
    expect(args.formats).toEqual(['html']);
    expect(args.failOnIssues).toBe(false);
  });

  it('accepts the CI report formats', () => {
    const args = parseArgs(['scan', '--format', 'sarif,junit,csv']);
    expect(args.formats).toEqual(['sarif', 'junit', 'csv']);
  });

  it('rejects unknown commands and options', () => {
    expect(() => parseArgs(['nope'])).toThrow(CliUsageError);
    expect(() => parseArgs(['scan', '--bogus'])).toThrow(CliUsageError);
    expect(() => parseArgs(['scan', '--format', 'pdf'])).toThrow(CliUsageError);
  });
});
