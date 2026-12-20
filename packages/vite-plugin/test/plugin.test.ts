import { describe, expect, it } from 'vitest';
import ally from '../src/index.ts';

describe('@ally/vite-plugin', () => {
  it('injects data-ally-source with file:line:column into JSX elements', () => {
    const plugin = ally();
    const filename = `${process.cwd()}/src/App.tsx`;
    const code = [
      'export function App() {',
      '  return (',
      '    <div>',
      '      <img src="logo.png" alt="" />',
      '      <button>Hi</button>',
      '    </div>',
      '  );',
      '}',
      '',
    ].join('\n');

    const result = plugin.transform(code, filename);
    expect(result).not.toBeNull();
    expect(result!.map).toBeDefined();
    const sources = [...result!.code.matchAll(/data-ally-source="([^"]+)"/g)].map((m) => m[1]);
    expect(sources).toHaveLength(3);
    expect(sources[0]).toBe('src/App.tsx:3:5');
    expect(sources[1]).toBe('src/App.tsx:4:7');
    expect(sources[2]).toBe('src/App.tsx:5:7');
  });

  it('skips non-JSX files, parse errors, and already annotated elements', () => {
    const plugin = ally();
    expect(plugin.transform('const x = 1;', `${process.cwd()}/src/util.ts`)).toBeNull();
    expect(plugin.transform('<div>', `${process.cwd()}/src/Broken.tsx`)).toBeNull();

    const result = plugin.transform(
      '<div data-ally-source="keep.tsx:1:1" />',
      `${process.cwd()}/src/Keep.tsx`,
    );
    expect(result).not.toBeNull();
    expect(result!.code.match(/data-ally-source/g)).toHaveLength(1);
    expect(result!.code).toContain('keep.tsx:1:1');
  });

  it('injects the SDK script tag in dev HTML when an ingest key is provided', () => {
    const plugin = ally({ ingestKey: 'ally_ing_123', apiUrl: 'http://localhost:3001/' });
    const out = plugin.transformIndexHtml('<html><head></head><body></body></html>');
    expect(out.tags).toEqual([
      {
        tag: 'script',
        attrs: {
          src: 'http://localhost:3001/sdk.js',
          'data-ally-key': 'ally_ing_123',
          'data-ally-api': 'http://localhost:3001',
        },
        injectTo: 'head',
      },
    ]);
    expect(ally().transformIndexHtml('<html></html>').tags).toHaveLength(0);
  });
});
