import { litMeshes } from './track-world.js';

// Reads the light of the circuit in a worker, while the world is being built
function readTrackLight() {
  return new Promise((resolve) => {
    const reader = new Worker(new URL('./track-light-worker.js', import.meta.url), { type: 'module' });
    reader.onmessage = ({ data }) => { resolve(data); reader.terminate(); };
    reader.onerror = () => resolve({});
  });
}

// Hands every corner its light. False when it was made for another shape of the world
function applyCorners(still, bytes) {
  const list = litMeshes(still);
  if (!bytes || list.reduce((sum, o) => sum + o.geometry.attributes.baked.array.length, 0) !== bytes.length) return false;
  let at = 0;
  for (const { geometry: { attributes: { baked } } } of list) {
    baked.array.set(bytes.subarray(at, at += baked.array.length));
    baked.needsUpdate = true;
  }
  return true;
}

export { applyCorners, readTrackLight };
