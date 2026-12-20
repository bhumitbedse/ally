import { mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const root = fileURLToPath(new URL('.', import.meta.url));
const dist = new URL('./dist/', import.meta.url);

await mkdir(dist, { recursive: true });
await Promise.all([
  build({
    entryPoints: [`${root}src/auto.ts`],
    bundle: true,
    format: 'iife',
    globalName: 'Ally',
    outfile: `${root}dist/ally.js`,
    platform: 'browser',
    target: ['es2020'],
    sourcemap: true,
  }),
  build({
    entryPoints: [`${root}src/index.ts`],
    bundle: true,
    format: 'esm',
    outfile: `${root}dist/ally.mjs`,
    platform: 'browser',
    target: ['es2020'],
    sourcemap: true,
  }),
]);
