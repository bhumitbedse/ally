export type ReportFormat = 'html' | 'json' | 'sarif' | 'junit' | 'csv';
const FORMATS: ReportFormat[] = ['html', 'json', 'sarif', 'junit', 'csv'];

export interface CliArgs {
  command: 'scan';
  paths: string[];
  out: string;
  formats: ReportFormat[];
  failOnIssues: boolean;
}

export const USAGE = `Usage: ally scan [paths...] [options]

Scans HTML files for WCAG 2.2 AA issues and writes a report.

Options:
  --out <dir>        Output directory (default: ally-report)
  --format <list>    Comma-separated: html,json,sarif,junit,csv (default: html,json)
  --no-fail          Always exit 0, even with critical/serious issues
  -h, --help         Show this help`;

export class CliUsageError extends Error {}

export function parseArgs(argv: string[]): CliArgs {
  if (argv.length === 0 || argv.includes('-h') || argv.includes('--help')) {
    throw new CliUsageError(USAGE);
  }

  const [command, ...rest] = argv;
  if (command !== 'scan') {
    throw new CliUsageError(`Unknown command "${command}".\n\n${USAGE}`);
  }

  const result: CliArgs = {
    command: 'scan',
    paths: [],
    out: 'ally-report',
    formats: ['html', 'json'],
    failOnIssues: true,
  };

  for (let i = 0; i < rest.length; i += 1) {
    const arg = rest[i]!;
    if (arg === '--out') {
      const value = rest[i + 1];
      if (!value) throw new CliUsageError('Missing value for --out');
      result.out = value;
      i += 1;
    } else if (arg === '--format') {
      const value = rest[i + 1];
      if (!value) throw new CliUsageError('Missing value for --format');
      const formats = value
        .split(',')
        .map((f) => f.trim())
        .filter(Boolean);
      if (formats.length === 0 || formats.some((f) => !FORMATS.includes(f as ReportFormat))) {
        throw new CliUsageError(`Unsupported format "${value}". Use ${FORMATS.join(',')}.`);
      }
      result.formats = formats as CliArgs['formats'];
      i += 1;
    } else if (arg === '--no-fail') {
      result.failOnIssues = false;
    } else if (arg.startsWith('--')) {
      throw new CliUsageError(`Unknown option "${arg}".\n\n${USAGE}`);
    } else {
      result.paths.push(arg);
    }
  }

  if (result.paths.length === 0) result.paths.push('.');
  return result;
}
