import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { join, relative, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { randomUUID } from 'node:crypto';
import {
  manualChecksFor,
  summarize,
  type Issue,
  type PageResult,
  type ScanResult,
} from '@ally/core';
import { renderCsvReport } from '@ally/core/report/csv';
import { renderHtmlReport } from '@ally/core/report/html';
import { renderJsonReport } from '@ally/core/report/json';
import { renderJunitReport } from '@ally/core/report/junit';
import { renderSarifReport } from '@ally/core/report/sarif';
import { parseArgs } from './args.js';
import { findHtmlFiles } from './files.js';
import { scanHtml } from './scan-html.js';

export interface RunIo {
  cwd?: string;
  log?: (line: string) => void;
}

export async function runCli(argv: string[], io: RunIo = {}): Promise<number> {
  const args = parseArgs(argv);
  const cwd = io.cwd ?? process.cwd();
  const log = io.log ?? ((line: string) => console.log(line));

  const fileSet = new Set<string>();
  for (const input of args.paths) {
    const found = await findHtmlFiles(resolve(cwd, input));
    for (const file of found) fileSet.add(file);
  }
  const files = [...fileSet].sort();

  if (files.length === 0) {
    log('No HTML files found.');
    return 2;
  }

  const startedAt = new Date().toISOString();
  const scanId = `cli-${randomUUID().slice(0, 8)}`;
  const pages: PageResult[] = [];
  const issues: Issue[] = [];

  for (const file of files) {
    const displayUrl = relative(cwd, file) || file;
    const html = await readFile(file, 'utf8');
    const fileIssues = await scanHtml(html, pathToFileURL(file).href, {
      scanId,
      surface: 'cli',
      pageUrl: displayUrl,
    });
    issues.push(...fileIssues);
    pages.push({ url: displayUrl, issues: fileIssues.length, scannedAt: new Date().toISOString() });
  }

  const manualChecks = manualChecksFor(issues);
  const scan: ScanResult = {
    scanId,
    surface: 'cli',
    startedAt,
    finishedAt: new Date().toISOString(),
    pages,
    issues,
    manualChecks,
    summary: summarize(issues, manualChecks),
  };

  const outDir = resolve(cwd, args.out);
  await mkdir(outDir, { recursive: true });
  const written: string[] = [];
  if (args.formats.includes('html')) {
    const file = join(outDir, 'report.html');
    await writeFile(file, renderHtmlReport(scan), 'utf8');
    written.push(file);
  }
  if (args.formats.includes('json')) {
    const file = join(outDir, 'report.json');
    await writeFile(file, renderJsonReport(scan), 'utf8');
    written.push(file);
  }
  if (args.formats.includes('sarif')) {
    const file = join(outDir, 'report.sarif');
    await writeFile(file, renderSarifReport(scan), 'utf8');
    written.push(file);
  }
  if (args.formats.includes('junit')) {
    const file = join(outDir, 'report.junit.xml');
    await writeFile(file, renderJunitReport(scan), 'utf8');
    written.push(file);
  }
  if (args.formats.includes('csv')) {
    const file = join(outDir, 'report.csv');
    await writeFile(file, renderCsvReport(scan), 'utf8');
    written.push(file);
  }

  const { byImpact } = scan.summary;
  log(
    `Scanned ${files.length} page(s): ${issues.length} issue(s) — critical ${byImpact.critical}, serious ${byImpact.serious}, moderate ${byImpact.moderate}, minor ${byImpact.minor}`,
  );
  log(`Manual checks required: ${manualChecks.length}`);
  for (const file of written) log(`Report: ${relative(cwd, file)}`);

  if (args.failOnIssues && (byImpact.critical > 0 || byImpact.serious > 0)) return 1;
  return 0;
}
