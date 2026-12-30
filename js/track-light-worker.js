import { unsqueeze } from './sun-map.js';
import { TRACK_CORNERS, TRACK_GROUND } from './track-light-files.js';
import { TRACK_SUN_MAP, trackSunFile } from './track-sun-map.js';

async function read(name) {
  const answer = await fetch(new URL(`../baked/${name}`, import.meta.url));
  if (!answer.ok) throw new Error(`${name} ${answer.status}`);
  return new Uint8Array(await new Response(answer.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
}

const { width, layers } = TRACK_SUN_MAP;
// Without one of them the game still uses the others
const missing = (error) => { console.warn('[light] not from the file:', error.message); return null; };
Promise.all([
  read(TRACK_CORNERS).catch(missing), read(TRACK_GROUND).catch(missing),
  Promise.all(Array.from({ length: layers }, async (_, i) => unsqueeze(await read(trackSunFile(i)), width))).catch(missing)
]).then(([corners, ground, shadows]) => postMessage({ corners, ground, shadows }, [corners, ground, ...(shadows ?? [])].filter(Boolean).map((list) => list.buffer)));
