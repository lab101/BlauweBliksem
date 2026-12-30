import { TRACK } from './track-map.js';

// The shadows of all that stands still on the circuit, seen from the sun; read by the same shader as those of the city.
// Sized so that a texel is about 12 cm of road
const AREA = { minX: -770, maxX: 1050, minZ: -710, maxZ: 440, low: 0, high: 70 }; // m where shadows can fall
const EDGE = 4;

// The way to the sun
function sunWay({ elevation, turn } = TRACK.light.sun) {
  const el = elevation * Math.PI / 180, az = turn * Math.PI / 180;
  return { x: Math.cos(el) * Math.sin(az), y: Math.sin(el), z: Math.cos(el) * Math.cos(az) };
}

function measure() {
  const L = sunWay(), flat = Math.hypot(L.x, L.z), U = [L.z / flat, 0, -L.x / flat], V = [L.y * U[2], L.z * U[0] - L.x * U[2], -L.y * U[0]];
  const range = (way) => {
    let from = Infinity, to = -Infinity;
    for (const x of [AREA.minX, AREA.maxX]) for (const y of [AREA.low, AREA.high]) for (const z of [AREA.minZ, AREA.maxZ]) {
      const d = way[0] * x + way[1] * y + way[2] * z;
      from = Math.min(from, d);
      to = Math.max(to, d);
    }
    return [from - EDGE, to + EDGE];
  };
  return { across: range(U), up: range(V) };
}

const TRACK_SUN_MAP = { width: 4096, height: 8192, layers: 4, ...measure(), depth: [-950, 1500], bias: 0.05 };
const trackSunFile = (layer) => `track-shadow-${layer}.bin`;

export { TRACK_SUN_MAP, sunWay, trackSunFile };
