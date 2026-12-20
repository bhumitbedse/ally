import { copyFile, mkdir, rm } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const root = fileURLToPath(new URL('.', import.meta.url));
const dist = join(root, 'dist');
const require = createRequire(import.meta.url);
const axeDir = dirname(require.resolve('axe-core'));

await rm(dist, { recursive: true, force: true });
await mkdir(dist, { recursive: true });
await build({
  entryPoints: [join(root, 'src/popup.ts')],
  bundle: true,
  format: 'iife',
  outfile: join(dist, 'popup.js'),
  platform: 'browser',
  target: ['chrome110'],
  sourcemap: true,
});

await copyFile(join(root, 'manifest.json'), join(dist, 'manifest.json'));
for (const file of ['popup.html', 'styles.css']) {
  await copyFile(join(root, 'src', file), join(dist, file));
}
await copyFile(join(axeDir, 'axe.min.js'), join(dist, 'axe.min.js'));
