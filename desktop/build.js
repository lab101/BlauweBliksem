import { execFileSync } from 'node:child_process';
import { cp, mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { packager } from '@electron/packager';
import { isCurrent } from '../server/baked.js';
import { localFonts } from './fonts.js';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const DIST = join(ROOT, 'dist');
const STAGE = join(DIST, 'stage');
const NAME = 'Blauwe Bliksem Race Game';

const WINDOWS = process.platform === 'win32';
// On Windows the app is a folder with the .exe in it
const bundle = join(DIST, WINDOWS ? NAME : `${NAME}.app`);
// On Windows npm is a script, which only a shell can start
const npm = (args, cwd) => execFileSync('npm', args, { cwd, stdio: 'inherit', shell: WINDOWS });

// There is one build, and it is not replaced while someone is playing it
function isOpen() {
  if (WINDOWS) return execFileSync('tasklist', ['/FI', `IMAGENAME eq ${NAME}.exe`, '/FO', 'CSV', '/NH']).includes(NAME);
  try {
    return Boolean(execFileSync('pgrep', ['-f', join(bundle, 'Contents/MacOS')]).length);
  } catch {
    return false;
  }
}
if (isOpen()) {
  console.error(`${NAME} is open. Quit it first.`);
  process.exit(1);
}

const info = JSON.parse(await readFile(join(ROOT, 'package.json'), 'utf8'));

npm(['run', 'build:engine'], ROOT);
if (!(await isCurrent(ROOT)) || !(await isCurrent(ROOT, 'circuit'))) npm(['run', 'bake'], ROOT);
await rm(STAGE, { recursive: true, force: true });
await mkdir(STAGE, { recursive: true });
for (const item of ['index.html', 'LICENSE', 'js', 'css', 'sounds', 'baked', 'vendor', 'server', 'desktop/main.js', 'package-lock.json']) {
  await cp(join(ROOT, item), join(STAGE, item), { recursive: true });
}
await writeFile(join(STAGE, 'package.json'), JSON.stringify({ ...info, productName: NAME, main: 'desktop/main.js', scripts: {} }, null, 2));
npm(['ci', '--omit=dev'], STAGE);

await localFonts(STAGE);

const [folder] = await packager({
  dir: STAGE,
  out: DIST,
  name: NAME,
  appBundleId: 'be.blauwebliksem.racegame.engine',
  appCategoryType: 'public.app-category.racing-games',
  icon: join(ROOT, 'desktop', WINDOWS ? 'icon.ico' : 'icon.icns'),
  electronVersion: JSON.parse(await readFile(join(ROOT, 'node_modules/electron/package.json'), 'utf8')).version,
  platform: WINDOWS ? 'win32' : 'darwin',
  arch: WINDOWS ? 'x64' : 'arm64',
  asar: { unpack: '**/*.node' },
  prune: false,
  overwrite: true,
});

await rm(bundle, { recursive: true, force: true });
await rename(WINDOWS ? folder : join(folder, `${NAME}.app`), bundle);
await rm(folder, { recursive: true, force: true });
await rm(STAGE, { recursive: true, force: true });
// Changing the bundle breaks Electron's own signature, and macOS refuses to open it without one
if (!WINDOWS) execFileSync('codesign', ['--force', '--deep', '--sign', '-', bundle]);
console.log(bundle);
