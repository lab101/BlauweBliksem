import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, join, posix } from 'node:path';
import { fileURLToPath } from 'node:url';
import { WebSocketServer } from 'ws';
import { isCurrent } from './baked.js';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
// What the game reads first of the baked files of each world
const FIRST = { newyork: 'city.bin', circuit: 'track-corners.bin' };
const PUBLIC = ['/index.html', '/js/', '/css/', '/vendor/', '/sounds/', '/baked/', '/london/'];
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.woff2': 'font/woff2', '.flac': 'audio/flac', '.jpg': 'image/jpeg' };
const SEND_INTERVAL = 8;

async function serveFile(req, res) {
  try {
    const { pathname } = new URL(req.url, 'http://localhost');
    // Forward slashes on Windows too, where a backslash would also lead out of the folder
    const path = posix.normalize((pathname.endsWith('/') ? `${pathname}index.html` : decodeURIComponent(pathname)).replaceAll('\\', '/'));
    if (!PUBLIC.some((prefix) => path.startsWith(prefix))) throw new Error('not public');
    // Made from other code than this: the game then works it out itself
    const world = Object.keys(FIRST).find((name) => path === `/baked/${FIRST[name]}`);
    if (world && !(await isCurrent(ROOT, world))) throw new Error('out of date');
    const file = join(ROOT, path);
    if (!(await stat(file)).isFile()) throw new Error('not a file');
    res.writeHead(200, {
      'Content-Type': `${TYPES[extname(file)] ?? 'application/octet-stream'}; charset=utf-8`,
      'Cache-Control': 'no-cache',
    });
    createReadStream(file).on('error', () => res.destroy()).pipe(res);
  } catch {
    res.writeHead(404).end();
  }
}

export function startServer(wheel, port) {
  const server = createServer(serveFile);
  const sockets = new WebSocketServer({ server, path: '/wheel' });
  let latest = null;
  let dirty = false;

  const send = (socket, message) => {
    if (socket.readyState === 1 && socket.bufferedAmount < 4096) socket.send(JSON.stringify(message));
  };
  const broadcast = (message) => sockets.clients.forEach((socket) => send(socket, message));

  wheel.on('input', (input) => {
    latest = input;
    dirty = true;
  });
  wheel.on('status', (status) => {
    latest = null;
    dirty = false;
    broadcast({ status });
  });
  sockets.on('connection', (socket) => {
    socket.on('error', () => socket.terminate());
    send(socket, { status: wheel.status });
    if (latest) send(socket, { input: latest });
  });
  sockets.on('error', () => {});

  const timer = setInterval(() => {
    if (!dirty) return;
    dirty = false;
    broadcast({ input: latest });
  }, SEND_INTERVAL);

  server.on('close', () => clearInterval(timer));
  server.stop = () => {
    sockets.clients.forEach((socket) => socket.terminate());
    server.close();
  };
  server.listen(port, '127.0.0.1');
  return server;
}
