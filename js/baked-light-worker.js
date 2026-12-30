import { BOUNCE, BOUNCE_FILE } from './bounce-map.js';
import { SUN_MAP, sunMapFile, unsqueeze } from './sun-map.js';

// Reads the light and shadows of the city beside the game, which goes on building meanwhile
async function read(name, size) {
  const answer = await fetch(new URL(`../baked/${name}`, import.meta.url));
  if (!answer.ok) throw new Error(`${name} ${answer.status}`);
  const bytes = new Uint8Array(await new Response(answer.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
  if (bytes.length !== size) throw new Error(`${name} has another size`);
  return bytes;
}

const { width, height, layers } = SUN_MAP;
// Without one of them the game still uses the other
const missing = (error) => { console.warn('[light] not from the file:', error.message); return null; };
Promise.all([
  read(BOUNCE_FILE, BOUNCE.width * BOUNCE.height * 4 * BOUNCE.heights.length).catch(missing),
  Promise.all(Array.from({ length: layers }, async (_, i) => unsqueeze(await read(sunMapFile(i), width * height * 2), width))).catch(missing)
]).then(([bounce, shadows]) => postMessage({ bounce, shadows }, [bounce, ...(shadows ?? [])].filter(Boolean).map((list) => list.buffer)));
