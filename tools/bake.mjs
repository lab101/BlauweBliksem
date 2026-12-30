// Works out ahead what the game would otherwise do while loading, and the light of the desert circuit, and writes it to
// baked/. `npm run bake circuit` or `newyork` does one of the two. Run it after a change in js/:
// until then the server keeps the old files to itself, and the game works everything out as it loads.
import { once } from 'node:events';
import { mkdirSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { gzip } from 'node:zlib';
import { MADE_FROM, codeOf } from '../server/baked.js';
import { traceTrack } from './bake-track.mjs';
import { openGame } from './page.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url)), OUT = join(ROOT, 'baked');
mkdirSync(OUT, { recursive: true });

// The page sends its files here
const names = [], parts = {};
let bytes = 0;
async function keep(name, body, squeezed = true) {
  if (squeezed) body = await promisify(gzip)(body, { level: 9 });
  writeFileSync(join(OUT, name), body);
  names.push(name);
  bytes += body.length;
}
const inbox = createServer(async (req, res) => {
  const pieces = [];
  for await (const piece of req) pieces.push(piece);
  const name = decodeURIComponent(req.url.slice(1)), body = Buffer.concat(pieces);
  // Only the game's own numbers are read as they are
  if (req.method === 'POST' && /^[\w-]+\.\w+$/.test(name)) await keep(name, body, name !== 'city.bin');
  else if (req.method === 'POST') parts[name] = body;
  res.writeHead(204).end();
}).listen(0, '127.0.0.1');
await once(inbox, 'listening');

const SEND = `(name, body) => fetch('http://127.0.0.1:${inbox.address().port}/' + name, { method: 'POST', mode: 'no-cors', body })`;
const WORLDS = {
  newyork: {
    query: '?bake', port: 5236, debugPort: 9386,
    script: `(async () => {
      __bench.held = true;
      const send = ${SEND};
      const { baking } = await import('/js/saved.js');
      await send('city.bin', baking.file());
      const { bakeSunMap } = await import('/js/bake-sun-map.js'), { sunMapFile } = await import('/js/sun-map.js');
      const { bakeBounce } = await import('/js/bake-bounce.js'), { BOUNCE_FILE } = await import('/js/bounce-map.js');
      await send(BOUNCE_FILE, await bakeBounce(__bench.game));
      await bakeSunMap(__bench.game, (layer, bytes) => send(sunMapFile(layer), bytes));
    })()`
  },
  circuit: {
    query: '?bake&map=circuit', port: 5237, debugPort: 9387,
    script: `(async () => {
      __bench.held = true;
      const send = ${SEND};
      const { bakeSunMap } = await import('/js/bake-sun-map.js'), { TRACK_SUN_MAP, trackSunFile } = await import('/js/track-sun-map.js'), { sendTrack } = await import('/js/bake-track.js');
      await sendTrack(__bench.game, send);
      await bakeSunMap(__bench.game, (layer, bytes) => send(trackSunFile(layer), bytes), TRACK_SUN_MAP);
    })()`,
    async after() {
      const floats = (name) => { const { buffer, byteOffset, length } = parts[name]; return new Float32Array(buffer.slice(byteOffset, byteOffset + length)); };
      const files = await traceTrack({ corners: floats('corners'), colors: new Uint8Array(parts.colors), places: floats('places'), ways: floats('ways'), light: JSON.parse(parts.light) }, console.log);
      for (const [name, body] of Object.entries(files)) await keep(name, body);
    }
  }
};

const code = await codeOf(ROOT), start = Date.now(), only = process.argv[2];
if (only && !WORLDS[only]) throw new Error(`No world called ${only}`);
try {
  for (const [name, { query, port, debugPort, script, after }] of Object.entries(WORLDS)) {
    if (only && name !== only) continue;
    const game = await openGame({ folder: ROOT, port, debugPort, query });
    try {
      await game.load();
      await game.evaluate(script);
      const errors = await game.evaluate('__bench.errors');
      if (errors.length) throw new Error(errors.join('\n'));
    } finally {
      await game.close();
    }
    await after?.();
    writeFileSync(join(OUT, MADE_FROM[name]), code);
  }
  console.log(`${names.length} files, ${(bytes / 2 ** 20).toFixed(1)} MB in baked/, ${((Date.now() - start) / 1000).toFixed(0)} s`);
} finally {
  inbox.close();
}
