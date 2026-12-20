import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { runCli } from '../src/run.js';

let dir = '';

beforeAll(async () => {
  dir = await mkdtemp(join(tmpdir(), 'ally-cli-'));
  await mkdir(join(dir, 'site'), { recursive: true });
  await writeFile(
    join(dir, 'site', 'index.html'),
    `<!doctype html>
<html>
<head><title>Fixture page</title></head>
<body>
  <main>
    <img src="logo.png">
    <button><svg aria-hidden="true"></svg></button>
  </main>
</body>
</html>`,
    'utf8',
  );
});

afterAll(async () => {
  if (dir) await rm(dir, { recursive: true, force: true });
});

describe('ally scan', () => {
  it('finds violations, writes reports, and exits non-zero on serious issues', async () => {
    const logs: string[] = [];
    const code = await runCli(['scan', 'site', '--out', 'out'], {
      cwd: dir,
      log: (line) => logs.push(line),
    });

    expect(code).toBe(1);
    expect(logs.some((l) => l.includes('issue(s)'))).toBe(true);

    const json = JSON.parse(await readFile(join(dir, 'out', 'report.json'), 'utf8'));
    const ruleIds = json.issues.map((i: { ruleId: string }) => i.ruleId);
    expect(ruleIds).toContain('image-alt');
    expect(ruleIds).toContain('button-name');
    expect(ruleIds).toContain('html-has-lang');
    expect(json.pages).toHaveLength(1);
    expect(json.manualChecks.length).toBeGreaterThan(20);

    const imageAlt = json.issues.find((i: { ruleId: string }) => i.ruleId === 'image-alt');
    expect(imageAlt.wcag).toContain('1.1.1');
    expect(imageAlt.surface).toBe('cli');
    expect(imageAlt.pageUrl).toBe('site/index.html');
    expect(imageAlt.fingerprint).toBeTruthy();

    const html = await readFile(join(dir, 'out', 'report.html'), 'utf8');
    expect(html).toContain('Accessibility report');
    expect(html).toContain('Guided fix');
    expect(html).toContain('id="filter-severity"');
  });

  it('writes sarif, junit, and csv reports', async () => {
    const code = await runCli(
      ['scan', 'site', '--out', 'out-formats', '--format', 'sarif,junit,csv', '--no-fail'],
      { cwd: dir, log: () => {} },
    );
    expect(code).toBe(0);

    const sarif = JSON.parse(await readFile(join(dir, 'out-formats', 'report.sarif'), 'utf8'));
    expect(sarif.version).toBe('2.1.0');
    expect(sarif.runs[0].results.length).toBeGreaterThan(0);

    const junit = await readFile(join(dir, 'out-formats', 'report.junit.xml'), 'utf8');
    expect(junit).toContain('<testsuites');
    expect(junit).toContain('<testcase');

    const csv = await readFile(join(dir, 'out-formats', 'report.csv'), 'utf8');
    expect(csv.split('\n')[0]).toBe(
      'scanId,severity,ruleId,title,wcag,level,pageUrl,selector,source,helpUrl',
    );
    expect(csv.split('\n').length).toBeGreaterThan(2);
  });

  it('exits zero with --no-fail', async () => {
    const code = await runCli(['scan', 'site', '--out', 'out2', '--format', 'json', '--no-fail'], {
      cwd: dir,
      log: () => {},
    });
    expect(code).toBe(0);
  });

  it('returns 2 when no HTML files are found', async () => {
    const logs: string[] = [];
    const code = await runCli(['scan', 'missing-dir'], { cwd: dir, log: (line) => logs.push(line) });
    expect(code).toBe(2);
  });
});
