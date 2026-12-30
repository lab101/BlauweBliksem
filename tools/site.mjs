// Puts the game in docs/ as plain files that any web host can serve, from any folder: npm run site
import { cp, mkdir, readdir, rm, stat, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { MADE_FROM, isCurrent } from '../server/baked.js';

const ROOT = fileURLToPath(new URL('..', import.meta.url)), OUT = join(ROOT, 'docs');
const MOST = 95 * 2 ** 20; // bytes: GitHub refuses files of 100 MB
// city.bin is too large, and takes longer to download than to work out
const LEFT_OUT = ['city.bin', '.DS_Store', ...Object.values(MADE_FROM)];

for (const world of Object.keys(MADE_FROM)) {
  if (!(await isCurrent(ROOT, world))) throw new Error(`The baked files of ${world} are older than js/: run npm run bake first`);
}
await rm(OUT, { recursive: true, force: true });
await mkdir(OUT);
for (const item of ['index.html', 'LICENSE', 'CREDITS.md', 'css', 'js', 'vendor', 'sounds', 'baked']) {
  await cp(join(ROOT, item), join(OUT, item), { recursive: true, filter: (path) => !LEFT_OUT.some((name) => path.endsWith(name)) });
}
// Or GitHub Pages leaves out some files
await writeFile(join(OUT, '.nojekyll'), '');

let files = 0, bytes = 0;
for (const entry of await readdir(OUT, { recursive: true, withFileTypes: true })) {
  if (!entry.isFile()) continue;
  const { size } = await stat(join(entry.parentPath, entry.name));
  if (size > MOST) throw new Error(`${entry.name} is too large for GitHub`);
  files++;
  bytes += size;
}
console.log(`docs/: ${files} files, ${(bytes / 2 ** 20).toFixed(1)} MB`);
