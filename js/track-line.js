import { wrap } from './track-path.js';

const LEVELS = [24, 12, 6, 3], ROUNDS = 500, ROOM = 1.35; // points per step, from coarse to fine; m kept from the edge

// Reads a closed list of numbers in between its places
const between = (list, f) => {
  const a = Math.floor(f), t = f - a, n = list.length;
  return list[wrap(a, n)] + (list[wrap(a + 1, n)] - list[wrap(a, n)]) * t;
};

// The line good drivers take: the least bent one that fits on the road. m left of the middle, for each point of the path
function racingLine(path, halfWidth) {
  const { points, count } = path, most = halfWidth - ROOM;
  let off = [0];
  for (const every of LEVELS) {
    const n = Math.round(count / every), at = Array.from({ length: n }, (_, i) => points[Math.round(i * count / n) % count]);
    off = Array.from({ length: n }, (_, i) => between(off, i / n * off.length));
    const x = (i) => at[wrap(i, n)].x + at[wrap(i, n)].tz * off[wrap(i, n)], z = (i) => at[wrap(i, n)].z - at[wrap(i, n)].tx * off[wrap(i, n)];
    for (let round = 0; round < ROUNDS; round++) for (let i = 0; i < n; i++) {
      const p = at[i], mx = (4 * (x(i - 1) + x(i + 1)) - x(i - 2) - x(i + 2)) / 6, mz = (4 * (z(i - 1) + z(i + 1)) - z(i - 2) - z(i + 2)) / 6;
      off[i] = Math.max(-most, Math.min(most, (mx - p.x) * p.tz - (mz - p.z) * p.tx));
    }
  }
  return Float32Array.from(points, (_, i) => between(off, i / count * off.length));
}

export { racingLine };
