import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  manualChecksFor,
  normalizeAxeResults,
  summarize,
  type Issue,
  type ScanResult,
} from '@ally/core';
import { buildApp } from '../src/app.js';
import { createDb, migrateDb, type Db } from '../src/db/client.js';

let db: Db;
let app: ReturnType<typeof buildApp>;

beforeAll(async () => {
  ({ db } = createDb());
  await migrateDb(db);
  app = buildApp({ db });
});

afterAll(async () => {
  await app.close();
});

async function createProject(name: string) {
  const res = await app.inject({ method: 'POST', url: '/projects', payload: { name } });
  expect(res.statusCode).toBe(201);
  return res.json() as {
    project: { id: string; name: string };
    apiKey: string;
    ingestKey: string;
  };
}

function makeIssue(overrides: Partial<Issue> = {}): Issue {
  return {
    id: 'fp-image-alt',
    scanId: 'scan',
    ruleId: 'image-alt',
    wcag: ['1.1.1'],
    level: 'A',
    impact: 'critical',
    title: 'Images must have alternative text',
    description: 'Ensure <img> elements have alternate text',
    helpUrl: 'https://dequeuniversity.com/rules/axe/4.14/image-alt',
    selector: '#logo',
    html: '<img src="logo.png">',
    failureSummary: 'Element does not have an alt attribute',
    surface: 'cli',
    pageUrl: 'https://example.com/',
    fingerprint: 'fp-image-alt',
    status: 'open',
    ...overrides,
  };
}

function makeScan(scanId: string, issues: Issue[], offsetSeconds = 0): ScanResult {
  const stamp = new Date(Date.UTC(2026, 11, 20, 0, 0, offsetSeconds)).toISOString();
  const normalized = issues.map((issue) => ({ ...issue, scanId }));
  const manualChecks = manualChecksFor(normalized);
  return {
    scanId,
    surface: 'cli',
    startedAt: stamp,
    finishedAt: stamp,
    pages: [{ url: 'https://example.com/', issues: normalized.length, scannedAt: stamp }],
    issues: normalized,
    manualChecks,
    summary: summarize(normalized, manualChecks),
  };
}

describe('Ally API', () => {
  it('serves health and creates projects with an API key', async () => {
    const health = await app.inject({ method: 'GET', url: '/health' });
    expect(health.json()).toEqual({ ok: true });

    const { project, apiKey, ingestKey } = await createProject('Acme');
    expect(project.id).toMatch(/^proj_/);
    expect(apiKey).toMatch(/^ally_/);
    expect(ingestKey).toMatch(/^ally_ing_/);
    expect(ingestKey).not.toBe(apiKey);

    const me = await app.inject({
      method: 'GET',
      url: '/me',
      headers: { 'x-api-key': apiKey },
    });
    expect(me.statusCode).toBe(200);
    expect(me.json()).toEqual({ id: project.id, name: 'Acme' });
  });

  it('rejects scans without a valid API key or body', async () => {
    const { apiKey } = await createProject('Auth Co');
    const payload = makeScan('scan-auth-1', [makeIssue()], 0);

    const noKey = await app.inject({ method: 'POST', url: '/scans', payload });
    expect(noKey.statusCode).toBe(401);

    const badKey = await app.inject({
      method: 'POST',
      url: '/scans',
      headers: { 'x-api-key': 'ally_bogus' },
      payload,
    });
    expect(badKey.statusCode).toBe(401);

    const invalid = await app.inject({
      method: 'POST',
      url: '/scans',
      headers: { 'x-api-key': apiKey },
      payload: { scanId: 'bad', surface: 'cli', issues: 'nope' },
    });
    expect(invalid.statusCode).toBe(400);
  });

  it('ingests a scan, retrieves it, renders the report, and tracks regressions', async () => {
    const { project, apiKey } = await createProject('Regression Co');
    const headers = { 'x-api-key': apiKey };

    const first = makeScan('scan-r1', [makeIssue()], 1);
    const ingest1 = await app.inject({ method: 'POST', url: '/scans', headers, payload: first });
    expect(ingest1.statusCode).toBe(201);
    expect(ingest1.json().history).toEqual({ new: 1, persistent: 0, fixed: 0 });
    expect(ingest1.json().projectId).toBe(project.id);

    const dup = await app.inject({ method: 'POST', url: '/scans', headers, payload: first });
    expect(dup.statusCode).toBe(409);

    const fetched = await app.inject({ method: 'GET', url: '/scans/scan-r1', headers });
    expect(fetched.statusCode).toBe(200);
    const body = fetched.json();
    expect(body.scan.projectId).toBe(project.id);
    expect(body.issues).toHaveLength(1);
    expect(body.issues[0].ruleId).toBe('image-alt');
    expect(body.manualChecks.length).toBeGreaterThan(20);

    const report = await app.inject({ method: 'GET', url: '/scans/scan-r1/report', headers });
    expect(report.statusCode).toBe(200);
    expect(report.headers['content-type']).toContain('text/html');
    expect(report.body).toContain('Accessibility report');
    expect(report.body).toContain('Images must have alternative text');

    const list = await app.inject({ method: 'GET', url: `/projects/${project.id}/scans`, headers });
    expect(list.statusCode).toBe(200);
    expect(list.json()).toHaveLength(1);

    const second = makeScan('scan-r2', [makeIssue(), makeIssue({ id: 'fp-label', fingerprint: 'fp-label', ruleId: 'label', title: 'Form elements must have labels', impact: 'serious', selector: '#email' })], 2);
    const ingest2 = await app.inject({ method: 'POST', url: '/scans', headers, payload: second });
    expect(ingest2.json().history).toEqual({ new: 1, persistent: 1, fixed: 0 });

    const third = makeScan('scan-r3', [], 3);
    const ingest3 = await app.inject({ method: 'POST', url: '/scans', headers, payload: third });
    expect(ingest3.json().history).toEqual({ new: 0, persistent: 0, fixed: 2 });

    const history = await app.inject({ method: 'GET', url: '/scans/scan-r3', headers });
    const statuses = history.json().history.map((h: { status: string }) => h.status);
    expect(statuses).toEqual(['fixed', 'fixed']);
  });

  it('serves the browser SDK bundle', async () => {
    const bundleUrl = new URL('../../../packages/sdk/dist/ally.js', import.meta.url);
    if (!existsSync(bundleUrl)) {
      const buildScript = fileURLToPath(
        new URL('../../../packages/sdk/build.mjs', import.meta.url),
      );
      execFileSync(process.execPath, [buildScript], { stdio: 'ignore' });
    }
    const res = await app.inject({ method: 'GET', url: '/sdk.js' });
    expect(res.statusCode).toBe(200);
    expect(res.headers['content-type']).toContain('javascript');
    expect(res.body).toContain('Ally');
  });

  it('scopes ingest keys to scan uploads, preserves source, and allows CORS preflight', async () => {
    const { project, apiKey, ingestKey } = await createProject('SDK Co');

    const preflight = await app.inject({ method: 'OPTIONS', url: '/scans' });
    expect(preflight.statusCode).toBe(204);
    expect(preflight.headers['access-control-allow-origin']).toBe('*');
    expect(preflight.headers['access-control-allow-headers']).toContain('x-api-key');

    const source = { file: 'src/components/Hero.tsx', line: 42, column: 7 };
    const payload = makeScan('scan-sdk-1', [makeIssue({ source })], 5);
    const ingest = await app.inject({
      method: 'POST',
      url: '/scans',
      headers: { 'x-api-key': ingestKey },
      payload,
    });
    expect(ingest.statusCode).toBe(201);
    expect(ingest.headers['access-control-allow-origin']).toBe('*');
    expect(ingest.json().projectId).toBe(project.id);

    const me = await app.inject({ method: 'GET', url: '/me', headers: { 'x-api-key': ingestKey } });
    expect(me.statusCode).toBe(401);
    const directRead = await app.inject({
      method: 'GET',
      url: '/scans/scan-sdk-1',
      headers: { 'x-api-key': ingestKey },
    });
    expect(directRead.statusCode).toBe(401);

    const read = await app.inject({
      method: 'GET',
      url: '/scans/scan-sdk-1',
      headers: { 'x-api-key': apiKey },
    });
    expect(read.statusCode).toBe(200);
    expect(read.json().issues[0].source).toEqual(source);
  });

  it('rate limits ingest requests per project', async () => {
    const limited = buildApp({ db, rateLimitPerMinute: 2 });
    try {
      const created = await limited.inject({
        method: 'POST',
        url: '/projects',
        payload: { name: 'Limited Co' },
      });
      const { ingestKey } = created.json() as { ingestKey: string };
      const headers = { 'x-api-key': ingestKey };

      for (const scanId of ['scan-limit-1', 'scan-limit-2']) {
        const res = await limited.inject({
          method: 'POST',
          url: '/scans',
          headers,
          payload: makeScan(scanId, [], 6),
        });
        expect(res.statusCode).toBe(201);
      }
      const blocked = await limited.inject({
        method: 'POST',
        url: '/scans',
        headers,
        payload: makeScan('scan-limit-3', [], 7),
      });
      expect(blocked.statusCode).toBe(429);
    } finally {
      await limited.close();
    }
  });

  it('forbids access to another project and accepts normalized axe output', async () => {
    const a = await createProject('Project A');
    const b = await createProject('Project B');

    const issues = normalizeAxeResults(
      {
        violations: [
          {
            id: 'image-alt',
            impact: 'critical',
            tags: ['wcag2a', 'wcag111'],
            description: 'Ensure images have alt',
            help: 'Images must have alternative text',
            helpUrl: 'https://example.com',
            nodes: [{ html: '<img src="x.png">', target: ['#logo'] }],
          },
        ],
      },
      { scanId: 'scan-a1', surface: 'cli', pageUrl: 'https://a.example/' },
    );
    const normalized = makeScan('scan-a1', issues, 4);
    const ingest = await app.inject({
      method: 'POST',
      url: '/scans',
      headers: { 'x-api-key': a.apiKey },
      payload: normalized,
    });
    expect(ingest.statusCode).toBe(201);

    const forbidden = await app.inject({
      method: 'GET',
      url: '/scans/scan-a1',
      headers: { 'x-api-key': b.apiKey },
    });
    expect(forbidden.statusCode).toBe(403);

    const wrongList = await app.inject({
      method: 'GET',
      url: `/projects/${a.project.id}/scans`,
      headers: { 'x-api-key': b.apiKey },
    });
    expect(wrongList.statusCode).toBe(403);
  });
});
