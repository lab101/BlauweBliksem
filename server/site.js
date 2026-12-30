// The public website: only the game's files, no wheel. Everything is read once and kept in memory.
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { createServer } from 'node:http';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { gzip } from 'node:zlib';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const PUBLIC = ['/index.html', '/js/', '/css/', '/vendor/', '/sounds/', '/baked/', '/LICENSE'];
const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.md': 'text/plain; charset=utf-8',
  '': 'text/plain; charset=utf-8',
  '.woff2': 'font/woff2',
  '.flac': 'audio/flac',
  '.jpg': 'image/jpeg',
};
const compress = promisify(gzip);
const cache = new Map();

async function load(path) {
  const body = await readFile(join(ROOT, path));
  const type = TYPES[extname(path)] ?? 'application/octet-stream';
  const text = type.includes('charset');
  return {
    type,
    body: text ? null : body,
    zipped: text ? await compress(body) : null,
    etag: `W/"${createHash('sha1').update(body).digest('hex')}"`,
  };
}

function find(path) {
  if (!cache.has(path)) {
    const file = load(path);
    cache.set(path, file);
    file.catch(() => cache.delete(path));
  }
  return cache.get(path);
}

async function serve(req, res) {
  try {
    if (req.method !== 'GET' && req.method !== 'HEAD') return res.writeHead(405).end();
    const { pathname } = new URL(req.url, 'http://localhost');
    const path = normalize(pathname === '/' ? '/index.html' : decodeURIComponent(pathname));
    if (!PUBLIC.some((prefix) => (prefix.endsWith('/') ? path.startsWith(prefix) : path === prefix))) throw new Error('not public');
    const file = await find(path);
    const headers = { 'Content-Type': file.type, 'Cache-Control': 'no-cache', ETag: file.etag };
    if (file.zipped) headers.Vary = 'Accept-Encoding';
    if (req.headers['if-none-match'] === file.etag) return res.writeHead(304, headers).end();
    const zipped = file.zipped && /\bgzip\b/.test(req.headers['accept-encoding'] ?? '');
    if (zipped) headers['Content-Encoding'] = 'gzip';
    const body = zipped ? file.zipped : (file.body ?? (await readFile(join(ROOT, path))));
    headers['Content-Length'] = body.length;
    res.writeHead(200, headers).end(req.method === 'HEAD' ? undefined : body);
  } catch {
    res.writeHead(404).end();
  }
}

const port = Number(process.env.PORT) || 5230;
createServer(serve).listen(port, '127.0.0.1', () => console.log(`http://localhost:${port}`));
