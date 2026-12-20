import { mkdir, writeFile } from 'node:fs/promises';
import { join, relative, resolve } from 'node:path';
import { renderHtmlReport } from '@ally/core/report/html';
import { renderJsonReport } from '@ally/core/report/json';
import { crawlSite } from './crawl.js';

const USAGE = `Usage: ally-crawl <url> [options]

Crawls same-origin pages of a site, scans each with axe-core, and generates a report.

Options:
  --max-pages <n>   Maximum pages to scan (default: 10)
  --out <dir>       Output directory (default: ally-report)
  --api <url>       Ally API base URL to upload the scan
  --key <api-key>   API key for upload
  --allow-private   Allow localhost/private IPs (local development only)
  -h, --help        Show this help`;

interface Args {
  url: string;
  maxPages: number;
  out: string;
  api?: string;
  key?: string;
  allowPrivate: boolean;
}

function parseArgs(argv: string[]): Args {
  const args: Args = { url: '', maxPages: 10, out: 'ally-report', allowPrivate: false };
  const rest = [...argv];
  while (rest.length > 0) {
    const arg = rest.shift()!;
    if (arg === '--max-pages') {
      const value = rest.shift();
      const parsed = Number(value);
      if (!value || !Number.isInteger(parsed) || parsed < 1) throw new Error('Invalid --max-pages');
      args.maxPages = parsed;
    } else if (arg === '--out') {
      const value = rest.shift();
      if (!value) throw new Error('Missing --out value');
      args.out = value;
    } else if (arg === '--api') {
      const value = rest.shift();
      if (!value) throw new Error('Missing --api value');
      args.api = value;
    } else if (arg === '--key') {
      const value = rest.shift();
      if (!value) throw new Error('Missing --key value');
      args.key = value;
    } else if (arg === '--allow-private') {
      args.allowPrivate = true;
    } else if (arg.startsWith('--')) {
      throw new Error(`Unknown option ${arg}`);
    } else if (!args.url) {
      args.url = arg;
    } else {
      throw new Error(`Unexpected argument ${arg}`);
    }
  }
  if (!args.url) throw new Error('Missing URL');
  return args;
}

async function main(): Promise<number> {
  const argv = process.argv.slice(2);
  if (argv.length === 0 || argv.includes('-h') || argv.includes('--help')) {
    console.log(USAGE);
    return 0;
  }

  const args = parseArgs(argv);
  if (Boolean(args.api) !== Boolean(args.key)) {
    throw new Error('--api and --key must be provided together');
  }

  const scan = await crawlSite({
    startUrl: args.url,
    maxPages: args.maxPages,
    allowPrivate: args.allowPrivate,
    onPage: (url, count) => console.log(`Scanned ${url}: ${count} issue(s)`),
  });

  const outDir = resolve(process.cwd(), args.out);
  await mkdir(outDir, { recursive: true });
  const htmlPath = join(outDir, 'report.html');
  const jsonPath = join(outDir, 'report.json');
  await writeFile(htmlPath, renderHtmlReport(scan), 'utf8');
  await writeFile(jsonPath, renderJsonReport(scan), 'utf8');

  const { byImpact } = scan.summary;
  console.log(
    `Crawled ${scan.pages.length} page(s): ${scan.issues.length} issue(s) — critical ${byImpact.critical}, serious ${byImpact.serious}, moderate ${byImpact.moderate}, minor ${byImpact.minor}`,
  );
  console.log(`Report: ${relative(process.cwd(), htmlPath)}`);
  console.log(`Report: ${relative(process.cwd(), jsonPath)}`);

  if (args.api && args.key) {
    const response = await fetch(`${args.api.replace(/\/$/, '')}/scans`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-api-key': args.key },
      body: renderJsonReport(scan),
    });
    if (!response.ok) {
      throw new Error(`Upload failed (${response.status}): ${await response.text()}`);
    }
    const body = (await response.json()) as { scanId: string; history: unknown };
    console.log(`Uploaded scan ${body.scanId}; history: ${JSON.stringify(body.history)}`);
  }

  return 0;
}

try {
  process.exitCode = await main();
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 2;
}
