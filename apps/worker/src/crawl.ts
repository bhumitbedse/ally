import { existsSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { chromium } from 'playwright-core';
import axe from 'axe-core';
import {
  manualChecksFor,
  normalizeAxeResults,
  summarize,
  type AxeResultsLike,
  type Issue,
  type PageResult,
  type ScanResult,
} from '@ally/core';
import { assertSafeUrl } from './ssrf.js';

export interface CrawlOptions {
  startUrl: string;
  maxPages?: number;
  scanId?: string;
  timeoutMs?: number;
  allowPrivate?: boolean;
  chromePath?: string;
  onPage?: (url: string, issueCount: number) => void;
}

const CHROME_CANDIDATES = [
  process.env.CHROME_PATH,
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
  '/usr/bin/chromium-browser',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
];

export function findChrome(): string {
  for (const candidate of CHROME_CANDIDATES) {
    if (candidate && existsSync(candidate)) return candidate;
  }
  throw new Error('Chrome executable not found. Set CHROME_PATH to a Chrome/Chromium binary.');
}

function normalizeUrl(raw: string): string {
  const url = new URL(raw);
  url.hash = '';
  return url.href;
}

export async function crawlSite(opts: CrawlOptions): Promise<ScanResult> {
  const maxPages = opts.maxPages ?? 10;
  const timeoutMs = opts.timeoutMs ?? 15000;
  const scanId = opts.scanId ?? `crawl-${randomUUID().slice(0, 8)}`;
  const startedAt = new Date().toISOString();
  const start = await assertSafeUrl(opts.startUrl, { allowPrivate: opts.allowPrivate });
  const origin = start.origin;

  const browser = await chromium.launch({
    executablePath: opts.chromePath ?? findChrome(),
    headless: true,
    args: ['--no-sandbox', '--disable-dev-shm-usage'],
  });

  const seen = new Set<string>();
  const queue: string[] = [normalizeUrl(start.href)];
  const pages: PageResult[] = [];
  const issues: Issue[] = [];

  try {
    while (queue.length > 0 && pages.length < maxPages) {
      const nextUrl = queue.shift()!;
      if (seen.has(nextUrl)) continue;
      seen.add(nextUrl);
      await assertSafeUrl(nextUrl, { allowPrivate: opts.allowPrivate });

      const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
      const page = await context.newPage();
      try {
        // ponytail: validates requested URLs, not redirect hops; add route-level checks if
        // crawler is exposed to untrusted public input.
        await page.goto(nextUrl, { waitUntil: 'load', timeout: timeoutMs });
        const pageUrl = page.url();

        await page.addScriptTag({ content: axe.source });
        const raw = await page.evaluate(async () => {
          const instance = (
            window as unknown as {
              axe: { run: (doc: Document, options: unknown) => Promise<unknown> };
            }
          ).axe;
          return instance.run(document, { resultTypes: ['violations'] });
        });

        const pageIssues = normalizeAxeResults(raw as AxeResultsLike, {
          scanId,
          surface: 'crawler',
          pageUrl,
        });
        issues.push(...pageIssues);
        pages.push({ url: pageUrl, issues: pageIssues.length, scannedAt: new Date().toISOString() });
        opts.onPage?.(pageUrl, pageIssues.length);

        if (pages.length < maxPages) {
          const links = await page.$$eval('a[href]', (elements) =>
            elements.map((element) => (element as HTMLAnchorElement).href),
          );
          for (const link of links) {
            try {
              const url = new URL(link);
              url.hash = '';
              if (url.origin !== origin) continue;
              const href = url.href;
              if (!seen.has(href) && !queue.includes(href)) queue.push(href);
            } catch {
              // ignore malformed hrefs
            }
          }
        }
      } finally {
        await context.close();
      }
    }
  } finally {
    await browser.close();
  }

  const manualChecks = manualChecksFor(issues);
  return {
    scanId,
    surface: 'crawler',
    startedAt,
    finishedAt: new Date().toISOString(),
    pages,
    issues,
    manualChecks,
    summary: summarize(issues, manualChecks),
  };
}
