import * as THREE from 'three/webgpu';
import { Model } from './track-model.js';
import { hash } from './track-noise.js';
import { flower } from './track-cacti.js';
import { GOLDEN, leaf, mixed, tube } from './track-leaves.js';

const WOOD = { rough: 0.95, wear: 0, pattern: 'bark' };

// Stems that fork into twigs, with leaves along them. Further away there are fewer leaves, but larger ones
const BUSHES = {
  creosote: { stems: 12, twigs: 5, leaves: 11, wide: 0.75, high: 0.95, long: 0.052, broad: 0.026, hex: 0x59653a, tip: 0x8f9a58, wood: 0x5b4a3c, bloom: 0xe3bf3e },
  sage: { stems: 17, twigs: 4, leaves: 13, wide: 0.62, high: 0.62, long: 0.07, broad: 0.02, hex: 0x80835f, tip: 0xb5b48e, wood: 0x6d5d4e, spikes: 0xa9a585 },
  brittle: { stems: 14, twigs: 4, leaves: 10, wide: 0.5, high: 0.45, long: 0.085, broad: 0.046, hex: 0x7c8154, tip: 0xb0b07e, wood: 0x7b6a55, daisies: 22 },
  rabbit: { stems: 20, twigs: 4, leaves: 11, wide: 0.55, high: 0.72, long: 0.08, broad: 0.013, hex: 0x7b7f4a, tip: 0xa9a562, wood: 0x7d6b50, spikes: 0xd2a63a },
  dry: { stems: 15, twigs: 6, leaves: 4, wide: 0.7, high: 0.62, long: 0.045, broad: 0.02, hex: 0x9a8152, tip: 0xc2a873, wood: 0x8b7458 },
};

function bush(kind, seed, level) {
  const look = BUSHES[kind], m = new Model(), r = (a, b) => hash(a, b, seed), share = [0.8, 0.15, 0.028][level], bigger = [1.12, 2.1, 4.2][level];
  for (let i = 0; i < look.stems; i++) {
    const a = i * GOLDEN + r(i, 1) * 0.8, ring = Math.sqrt((i + 0.5) / look.stems), out = look.wide * ring * (0.8 + r(i, 2) * 0.4), high = look.high * (1.08 - ring * ring * 0.55) * (0.8 + r(i, 3) * 0.35), c = Math.cos(a), s = Math.sin(a);
    const path = [[c * 0.03, -0.06, s * 0.03, 0.013], [c * out * 0.38, high * 0.42, s * out * 0.38, 0.009], [c * out * 0.8 + (r(i, 4) - 0.5) * 0.08, high * 0.78, s * out * 0.8 + (r(i, 5) - 0.5) * 0.08, 0.006], [c * out, high, s * out, 0.003]];
    const paint = (k, t) => m.paint(mixed(look.wood, 0x3c2f26, 0.5 - t * 0.5), WOOD);
    const stem = level < 2 && (level === 0 || i % 3 === 0) ? tube(m, path, { sides: level ? 3 : 4, cuts: level ? 2 : 4, across: 0.05, paint }) : null;
    const curve = new THREE.CatmullRomCurve3(path.map(([x, y, z]) => new THREE.Vector3(x, y, z)));
    for (let k = 0; k < look.twigs; k++) {
      const t = k === look.twigs - 1 ? 0.97 : 0.2 + k / look.twigs * 0.75, from = curve.getPointAt(t), b = a + (k % 2 ? 1 : -1) * (0.5 + r(i, 20 + k) * 0.8), long = look.wide * (0.24 + r(i, 30 + k) * 0.18), lift = 0.55 + r(i, 40 + k) * 0.6;
      const to = [from.x + Math.cos(b) * Math.cos(lift) * long, from.y + Math.sin(lift) * long, from.z + Math.sin(b) * Math.cos(lift) * long], n = i * 10 + k;
      if (stem && !level) tube(m, [[...from.toArray(), 0.005], [(from.x + to[0]) / 2, (from.y + to[1]) / 2 - 0.01, (from.z + to[2]) / 2, 0.004], [...to, 0.002]], { sides: 3, cuts: 1, across: 0.03, paint });
      for (let j = 0; j < look.leaves; j++) {
        if (r(n, 60 + j) > share && !(level === 2 && j === 0 && k === look.twigs - 1)) continue;
        const u = 0.12 + (j + 0.5) / look.leaves * 0.9, at = from.toArray().map((v, axis) => v + (to[axis] - v) * u), inner = Math.min(1, Math.hypot(at[0], at[2]) / look.wide * 0.6 + at[1] / look.high * 0.5);
        leaf(m, { from: at, yaw: Math.PI / 2 - b + (j % 2 ? 1 : -1) * (0.7 + r(n, 80 + j) * 0.6), lift: 0.35 + r(n, 100 + j) * 0.8, long: look.long * (0.75 + r(n, 120 + j) * 0.5) * bigger, wide: look.broad * bigger, sink: 0.5, steps: level ? 1 : 2, hex: look.hex, tip: mixed(look.hex, look.tip, 0.4 + r(n, 140 + j) * 0.6).getHex(), dark: 0.42 + inner * 0.45 });
      }
      if (look.bloom && level < 2 && r(n, 7) < [0.4, 0.15][level]) flower(m, ...to, level ? 0.04 : 0.02, look.bloom);
      if (look.spikes && r(n, 8) < [1, 0.4, 0.12][level]) for (let j = 0; j < [5, 1, 1][level]; j++) leaf(m, { from: [to[0], to[1] + j * 0.018, to[2]], yaw: j * GOLDEN, lift: 1.1, long: 0.045 * bigger, wide: 0.017 * bigger, steps: 1, hex: look.spikes, dark: 0.75 });
    }
  }
  if (look.daisies && level < 2) for (let i = 0; i < look.daisies; i += level * 2 + 1) {
    const a = i * GOLDEN, out = Math.sqrt(i / look.daisies) * look.wide * 0.95, x = Math.cos(a) * out, z = Math.sin(a) * out, y = look.high * (1.25 - (out / look.wide) ** 2 * 0.5) + r(i, 9) * 0.08;
    if (!level) tube(m, [[x * 0.6, y * 0.5, z * 0.6, 0.004], [x * 0.9, y * 0.8, z * 0.9, 0.003], [x, y, z, 0.003]], { sides: 3, cuts: 2, paint: () => m.paint(0x8f8d5a, WOOD) });
    flower(m, x, y, z, level ? 0.055 : 0.036, 0xe6b52e, 0xa8661f);
  }
  return m.geometry();
}

// Stiff leaves around a heart above a skirt of dead ones, some with a stalk of bells
function rosette(m, { leaves, long, wide, skirt = 0, steps = 2, seed = 1, hex = 0x66713f, tip = 0xaaad70 }) {
  for (let i = 0; i < leaves; i++) leaf(m, { from: [Math.sin(i * GOLDEN) * 0.03, 0.02 + i / leaves * 0.06, Math.cos(i * GOLDEN) * 0.03], yaw: i * GOLDEN, lift: 0.02 + i / leaves * 1.4 + (hash(i, 1, seed) - 0.5) * 0.16, long: long * (0.85 + hash(i, 2, seed) * 0.25), wide, sink: 0.18 + (1 - i / leaves) * 0.25, steps, belly: 0.3, hex, tip, dark: 0.5, soft: 0.55 });
  for (let i = 0; i < skirt; i++) leaf(m, { from: [0, 0.01, 0], yaw: i * GOLDEN + 0.4, lift: -0.25 - hash(i, 3, seed) * 0.8, long: long * (0.7 + hash(i, 4, seed) * 0.25), wide: wide * 0.9, sink: 0.5, steps: 1, belly: 0.3, hex: 0x8a7048, tip: 0xb79f6d, dark: 0.6, soft: 0.55 });
}

function yucca(seed, level) {
  const m = new Model(), r = (n) => hash(n, 1, seed);
  m.at(0, 0.1, 0, () => rosette(m, { leaves: [92, 34, 15][level], long: 0.66, wide: [0.034, 0.055, 0.1][level], skirt: [26, 9, 0][level], steps: level ? 1 : 3, seed }));
  if (r(1) > 0.45) {
    const high = 1.7 + r(2) * 0.7, lean = 0.16;
    tube(m, [[0, 0.05, 0, 0.022], [0.02, high * 0.5, 0.01, 0.017], [lean, high, 0.04, 0.006]], { sides: [7, 4, 3][level], cuts: [6, 3, 2][level], across: 0.1, paint: (i, t) => m.paint(mixed(0x7b7a45, 0xa98a5c, t), WOOD) });
    for (let i = 0; i < [44, 15, 7][level]; i++) {
      const t = i / [44, 15, 7][level], a = i * GOLDEN, out = 0.06 + Math.sin((0.15 + t * 0.85) * Math.PI) * 0.12, y = high * (0.55 + t * 0.46), size = [0.05, 0.085, 0.14][level];
      const x = lean * (0.55 + t * 0.45) * 0.9 + Math.cos(a) * out, z = 0.03 + Math.sin(a) * out;
      if (level) m.at(x, y, z, () => m.paint(0xe2d8bb, { rough: 0.7, wear: 0 }).lathe([[0, -size], [size * 0.6, -size * 0.5], [0, size * 0.2]], { sides: 4 }));
      else for (let k = 0; k < 5; k++) leaf(m, { from: [x, y, z], yaw: k * 1.257, lift: -0.75, long: size, wide: size * 0.62, sink: 0.7, steps: 2, belly: 0.6, hex: 0xd8cfae, tip: 0xf0e9d2, dark: 0.8 });
    }
  }
  return m.geometry();
}

// Limbs that fork. each(path, depth, n): what grows on a limb
function grow(m, { seed, from, way, long, thick, depth, sides, cuts, forks, spread, rise, shrink, taper, paint, level = 0, each = null, bend = 0.5 }) {
  const r = (a, b) => hash(a, b, seed), limb = (p, dir, size, wide, d, n) => {
    const turn = (k, f) => new THREE.Vector3(r(n, k) - 0.5, (r(n, k + 1) - 0.5) * 0.6, r(n, k + 2) - 0.5).multiplyScalar(f), middle = dir.clone().add(turn(1, bend)).normalize(), end = middle.clone().add(turn(4, bend * 1.3)).normalize();
    const a = p.clone().addScaledVector(middle, size * 0.5), b = a.clone().addScaledVector(end, size * 0.5), last = d === depth, tip = wide * (last ? taper * 0.35 : taper);
    const path = [[...p.toArray(), wide], [...a.toArray(), (wide + tip) / 2], [...b.toArray(), tip]];
    tube(m, path, { sides: Math.max(3, sides - d * 2), cuts: Math.max(1, cuts - d), across: wide * 6, paint: (i, t) => paint(i, t, d), cap: level === 0 ? 2 : 1 });
    each?.({ path, end, last, n, d });
    if (last) return;
    const count = forks[d] ?? 2, first = r(n, 9) * 6.28;
    for (let i = 0; i < count; i++) {
      const angle = first + i / count * 6.28 + (r(n, 10 + i) - 0.5) * 0.9, next = end.clone().multiplyScalar(1 - spread * 0.4).add(new THREE.Vector3(Math.cos(angle) * spread, rise + (r(n, 20 + i) - 0.4) * 0.35, Math.sin(angle) * spread)).normalize(), t = i ? 0.62 + r(n, 30 + i) * 0.38 : 1;
      limb(a.clone().lerp(b, t * 2 - 1), next, size * (shrink + r(n, 40 + i) * 0.2), (i ? wide * 0.58 * (taper + 0.25) : tip * 0.98), d + 1, n * 4 + i + 1);
    }
  };
  limb(from, way.clone().normalize(), long, thick, 0, 1);
}

// A dead tree, bleached by the sun
function deadTree(seed, level) {
  const m = new Model(), paint = (i, t, d) => m.paint(mixed(0x86705a, 0xb7a48a, Math.min(1, d * 0.25 + hash(i, d, seed) * 0.35)), WOOD);
  grow(m, { seed, level, from: new THREE.Vector3(0, -0.25, 0), way: new THREE.Vector3(0.18, 1, 0.05), long: 1.7, thick: 0.17, depth: [5, 4, 3][level], sides: [12, 8, 5][level], cuts: [6, 4, 2][level], forks: [3, 3, 2, 2, 2], spread: 0.95, rise: 0.12, shrink: 0.56, taper: 0.62, paint, bend: 0.75 });
  // Roots that lie bare
  if (level < 2) for (let i = 0; i < 5; i++) { const a = i * 1.26 + hash(i, 1, seed), c = Math.cos(a), s = Math.sin(a); tube(m, [[c * 0.05, 0.3, s * 0.05, 0.09], [c * 0.24, 0.08, s * 0.24, 0.07], [c * 0.75, -0.06, s * 0.75, 0.03]], { sides: level ? 4 : 7, cuts: level ? 2 : 4, across: 0.4, paint: (k) => paint(k, 0, 0) }); }
  return m.geometry();
}

// A Joshua tree: thick limbs in a coat of dead leaves, each ending in a head of stiff green ones
function joshuaTree(seed, level) {
  const m = new Model(), turn = new THREE.Quaternion(), e = new THREE.Euler(), up = new THREE.Vector3(0, 1, 0);
  grow(m, {
    seed, level, from: new THREE.Vector3(0, -0.25, 0), way: new THREE.Vector3(0.06, 1, 0.04), long: 1.75, thick: 0.19, depth: level === 2 ? 2 : 3, sides: [13, 8, 5][level], cuts: [6, 4, 2][level], forks: [3, 2, 2], spread: 0.85, rise: 0.5, shrink: 0.5, taper: 0.8, bend: 0.35,
    paint: (i, t, d) => m.paint(mixed(0x5f5040, 0x92795a, hash(i, d, seed) * 0.6 + d * 0.12), WOOD),
    each: ({ path, end, last, n, d }) => {
      const [a, , b] = path, tilt = e.setFromQuaternion(turn.setFromUnitVectors(up, end), 'YXZ'), way = { rx: tilt.x, ry: tilt.y, rz: tilt.z };
      if (last) m.at(b[0], b[1], b[2], () => rosette(m, { leaves: [62, 22, 11][level], long: 0.27, wide: [0.023, 0.04, 0.075][level], skirt: [22, 8, 0][level], steps: level ? 1 : 2, seed: n, hex: 0x54693f, tip: 0x9aa56a }), way);
      if (d && !level) for (let i = 0; i < 34; i++) {
        const t = i / 34, p = [0, 1, 2].map((c) => a[c] + (b[c] - a[c]) * t), yaw = i * GOLDEN;
        leaf(m, { from: [p[0] + Math.sin(yaw) * a[3] * 0.8, p[1], p[2] + Math.cos(yaw) * a[3] * 0.8], yaw, lift: -0.7 - hash(i, n, seed) * 0.5, long: 0.17, wide: 0.022, steps: 1, belly: 0.3, hex: 0x84704f, tip: 0xb09a70, dark: 0.6, soft: 0.2 });
      }
    },
  });
  return m.geometry();
}

export { BUSHES, bush, deadTree, joshuaTree, yucca };
