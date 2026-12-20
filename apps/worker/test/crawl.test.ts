import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { crawlSite, findChrome } from '../src/crawl.js';

let server: Server;
let baseUrl = '';

beforeAll(async () => {
  server = createServer((req, res) => {
    res.setHeader('content-type', 'text/html; charset=utf-8');
    if (req.url === '/second') {
      res.end(`<!doctype html><html lang="en"><head><title>Second</title></head><body><main><button></button></main></body></html>`);
      return;
    }
    res.end(`<!doctype html><html lang="en"><head><title>Crawl home</title></head><body><main><img src="logo.png"><a href="/second">Next</a></main></body></html>`);
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const port = (server.address() as AddressInfo).port;
  baseUrl = `http://127.0.0.1:${port}`;
});

afterAll(async () => {
  await new Promise<void>((resolve) => server.close(() => resolve()));
});

describe('crawlSite', () => {
  it('crawls same-origin pages, scans with axe, and reports issues', async () => {
    const scan = await crawlSite({
      startUrl: `${baseUrl}/`,
      maxPages: 5,
      allowPrivate: true,
      chromePath: findChrome(),
    });

    expect(scan.surface).toBe('crawler');
    expect(scan.pages).toHaveLength(2);
    const ruleIds = scan.issues.map((issue) => issue.ruleId);
    expect(ruleIds).toContain('image-alt');
    expect(ruleIds).toContain('button-name');
    expect(scan.issues.every((issue) => issue.surface === 'crawler')).toBe(true);
    expect(scan.manualChecks.length).toBeGreaterThan(20);
    expect(scan.summary.byImpact.critical + scan.summary.byImpact.serious).toBeGreaterThan(0);
  }, 60000);

  it('refuses private URLs unless explicitly allowed', async () => {
    await expect(crawlSite({ startUrl: `${baseUrl}/`, maxPages: 1 })).rejects.toThrow(/Blocked/);
  });
});
