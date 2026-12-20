import { readdir, stat } from 'node:fs/promises';
import { join } from 'node:path';

const SKIP_DIRS = new Set(['node_modules', '.git', 'dist', '.next', 'ally-report']);

export async function findHtmlFiles(root: string): Promise<string[]> {
  let info;
  try {
    info = await stat(root);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return [];
    throw error;
  }
  if (info.isFile()) {
    return /\.html?$/i.test(root) ? [root] : [];
  }

  const found: string[] = [];
  async function walk(dir: string): Promise<void> {
    const entries = await readdir(dir, { withFileTypes: true });
    for (const entry of entries) {
      if (entry.isDirectory()) {
        if (SKIP_DIRS.has(entry.name)) continue;
        await walk(join(dir, entry.name));
      } else if (entry.isFile() && /\.html?$/i.test(entry.name)) {
        found.push(join(dir, entry.name));
      }
    }
  }

  await walk(root);
  return found.sort();
}
