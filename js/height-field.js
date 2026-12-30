import { ISLAND_BOUNDS } from './city-config.js';

// How high the city is, seen from above: one value for every square of STEP by STEP metres
const STEP = 2.5, TALLEST = 480; // m
const FIELD = {
  minX: ISLAND_BOUNDS.minX - 40, minZ: ISLAND_BOUNDS.minZ - 40,
  width: Math.ceil((ISLAND_BOUNDS.maxX - ISLAND_BOUNDS.minX + 80) / STEP), height: Math.ceil((ISLAND_BOUNDS.maxZ - ISLAND_BOUNDS.minZ + 80) / STEP)
};

// Finer near the ground
const toByte = (y) => Math.round(Math.sqrt(Math.min(1, Math.max(0, y) / TALLEST)) * 255);

function corners({ obb, minX, maxX, minZ, maxZ }) {
  if (!obb) return [[minX, minZ], [maxX, minZ], [maxX, maxZ], [minX, maxZ]];
  const { cx, cz, hx, hz, cs, sn } = obb;
  return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, v]) => [cx + u * hx * cs + v * hz * sn, cz - u * hx * sn + v * hz * cs]);
}

function rings(c) {
  if (!c.polygon) return [corners(c)];
  return [c.polygon.outer, ...(c.polygon.holes ?? [])].map((ring) => ring.map((p) => [p.x, p.z]));
}

// Every square with its middle inside the rings, row by row
function fill(data, outline, value) {
  const { minX, minZ, width, height } = FIELD;
  let from = Infinity, till = -Infinity;
  for (const ring of outline) for (const [, z] of ring) { from = Math.min(from, z); till = Math.max(till, z); }
  const first = Math.max(0, Math.ceil((from - minZ) / STEP - 0.5)), last = Math.min(height - 1, Math.floor((till - minZ) / STEP - 0.5));
  for (let row = first; row <= last; row++) {
    const z = minZ + (row + 0.5) * STEP, cuts = [];
    for (const ring of outline) for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const [ax, az] = ring[j], [bx, bz] = ring[i];
      if (az > z !== bz > z) cuts.push(ax + (z - az) / (bz - az) * (bx - ax));
    }
    cuts.sort((a, b) => a - b);
    for (let k = 0; k + 1 < cuts.length; k += 2) {
      const a = Math.max(0, Math.ceil((cuts[k] - minX) / STEP - 0.5)), b = Math.min(width - 1, Math.floor((cuts[k + 1] - minX) / STEP - 0.5));
      for (let i = row * width + a; i <= row * width + b; i++) if (data[i] < value) data[i] = value;
    }
  }
}

const LEAST = 3; // m: thinner things keep no light away
function heightField(colliders) {
  const data = new Uint8Array(FIELD.width * FIELD.height);
  for (const c of colliders) {
    if ((c.minY ?? 0) > 0.6 || !Number.isFinite(c.maxY) || c.soft || c.deck || Math.min(c.maxX - c.minX, c.maxZ - c.minZ) < LEAST) continue;
    fill(data, rings(c), toByte(c.maxY));
  }
  return data;
}

export { FIELD, STEP, TALLEST, heightField, toByte };
