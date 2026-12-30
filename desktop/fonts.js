import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

// Google gives browsers it knows the small font files
const CHROME = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36';

async function download(url, options) {
  const response = await fetch(url, options);
  if (!response.ok) throw new Error(`${response.status} ${url}`);
  return Buffer.from(await response.arrayBuffer());
}

// Puts the fonts of the page in `app`/vendor/fonts, so that the app starts without internet
export async function localFonts(app) {
  const page = join(app, 'index.html'), folder = join(app, 'vendor/fonts');
  const html = await readFile(page, 'utf8');
  const link = html.match(/href="(https:\/\/fonts\.googleapis\.com\/css2[^"]+)"/)[1];
  let css = (await download(link.replaceAll('&amp;', '&'), { headers: { 'User-Agent': CHROME } })).toString();
  const fonts = [...new Set(css.match(/https:\/\/[^)]+/g))];
  await mkdir(folder, { recursive: true });
  await Promise.all(fonts.map(async (font, i) => writeFile(join(folder, `${i}.woff2`), await download(font))));
  fonts.forEach((font, i) => { css = css.replaceAll(font, `./${i}.woff2`); });
  await writeFile(join(folder, 'fonts.css'), css);
  await writeFile(page, html.replace(/\s*<link rel="preconnect"[^>]*>/g, '').replace(link, './vendor/fonts/fonts.css'));
}
