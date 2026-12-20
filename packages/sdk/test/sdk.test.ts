// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { initAlly, scanPage } from '../src/index.ts';

describe('@ally/sdk', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    document.body.innerHTML = '';
  });

  it('scans the page, maps data-ally-source, and uploads with the ingest key', async () => {
    document.body.innerHTML = '<div data-ally-source="src/Hero.tsx:12:3"><img src="x.png"></div>';
    const fetchMock = vi.fn(async () => ({
      ok: true,
      status: 201,
      text: async () => '{"ok":true}',
    }));
    vi.stubGlobal('fetch', fetchMock);

    const scan = await scanPage({
      apiUrl: 'http://localhost:3001/',
      ingestKey: 'ally_ing_test',
      scanId: 'sdk-test',
      pageUrl: 'https://example.com/',
      doc: document,
    });

    expect(scan.surface).toBe('sdk');
    expect(scan.manualChecks.length).toBeGreaterThan(0);
    expect(scan.summary.totalIssues).toBe(scan.issues.length);
    const imageIssue = scan.issues.find((issue) => issue.ruleId === 'image-alt');
    expect(imageIssue).toBeDefined();
    expect(imageIssue?.source).toEqual({ file: 'src/Hero.tsx', line: 12, column: 3 });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('http://localhost:3001/scans');
    expect(init.method).toBe('POST');
    expect((init.headers as Record<string, string>)['x-api-key']).toBe('ally_ing_test');
    const uploaded = JSON.parse(init.body as string);
    expect(uploaded.scanId).toBe('sdk-test');
    expect(uploaded.issues.find((i: { ruleId: string }) => i.ruleId === 'image-alt').source).toEqual({
      file: 'src/Hero.tsx',
      line: 12,
      column: 3,
    });
  });

  it('initAlly runs a scan on demand without auto-scanning', async () => {
    document.body.innerHTML = '<main><h1>Hello</h1></main>';
    const handle = initAlly({ ingestKey: 'k', autoScan: false });
    const scan = await handle.scan({ scanId: 'manual-1', pageUrl: 'https://example.com/' });
    expect(scan.scanId).toBe('manual-1');
    expect(scan.surface).toBe('sdk');
    expect(scan.summary.totalIssues).toBe(scan.issues.length);
  });

  it('reports upload failures', async () => {
    document.body.innerHTML = '<main><h1>Hello</h1></main>';
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => ({ ok: false, status: 500, text: async () => 'boom' })),
    );
    await expect(
      scanPage({ apiUrl: 'http://localhost:3001', ingestKey: 'bad', scanId: 'fail-1' }),
    ).rejects.toThrow(/Ally upload failed \(500\)/);
  });
});
