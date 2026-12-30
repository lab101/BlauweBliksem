import { Model } from './track-model.js';
import { hash } from './track-noise.js';
import { GOLDEN, leaf, mixed, thorn, tube } from './track-leaves.js';

const SKIN = { rough: 0.8, wear: 0, pattern: 'cactus' }, PAD = { rough: 0.75, wear: 0, pattern: 'pad' }, SPINE = { rough: 0.7, wear: 0 };
const CREST = 0x7c8a5f, GROOVE = 0x3f5031, CORK = 0x8a7455, PALE = 0xd9cba6;

// A ribbed column with a rounded top. thorns: how far apart along a rib (m), 0 for none
function column(m, path, { ribs = 14, level = 0, thorns = 0, long = 0.035, cork = 0, seed = 1 } = {}) {
  const count = level ? [0, 8, 5][level] : ribs, fine = level ? 2 : 4, sides = count * fine;
  const length = path.slice(1).reduce((sum, p, i) => sum + Math.hypot(p[0] - path[i][0], p[1] - path[i][1], p[2] - path[i][2]), 0);
  const stem = tube(m, path, {
    sides, cuts: Math.max([8, 6, 4][level], Math.round(length / [0.24, 0.7, 1.4][level])), cap: [5, 2, 1][level], across: count,
    ring: (i) => {
      const d = i % fine / fine, off = d > 0.5 ? d - 1 : d; // 0 on the crest of a rib, a half in the groove
      return { out: 1 - 0.19 * (Math.abs(off) * 2) ** 1.7, turn: off * 1.7 };
    },
    paint: (i, t, y) => {
      const d = i % fine / fine, deep = 1 - Math.abs(1 - d * 2), old = cork ? Math.max(0, 1 - (y + 0.1) / cork) * (0.7 + 0.3 * hash(i, 3, seed)) : 0;
      m.paint(mixed(mixed(CREST, GROOVE, deep).getHex(), CORK, Math.min(1, old)), SKIN);
    },
  });
  if (!thorns || level) return stem;
  m.paint(PALE, SPINE);
  for (let k = 0; k < stem.long / thorns; k++) for (let i = 0; i < ribs; i++) {
    const t = Math.min(1, (k + 0.3 + (i % 2) * 0.5) * thorns / stem.long), { p, dir, way } = stem.at(t, i / ribs * Math.PI * 2, 0.99);
    for (let j = 0; j < 3; j++) {
      const up = [0.75, -0.6, 0.05][j] + (hash(i, k * 3 + j, seed) - 0.5) * 0.5, turn = [0.5, 0.1, -0.7][j] + (hash(k, i * 3 + j, seed) - 0.5) * 0.5, size = long * (0.7 + hash(i + j, k, seed) * 0.6);
      const x = dir.x + way.x * up - dir.z * turn, y = dir.y + way.y * up, z = dir.z + way.z * up + dir.x * turn, r = size / Math.hypot(x, y, z);
      thorn(m, p.toArray(), [x * r, y * r, z * r]);
    }
  }
  return stem;
}

// Petals around a yellow heart
function flower(m, x, y, z, size, petal, heart = 0xe2b83c) {
  m.at(x, y, z, () => {
    for (let i = 0; i < 9; i++) leaf(m, { from: [0, 0, 0], yaw: i * GOLDEN, lift: 0.75 - i % 2 * 0.35, long: size, wide: size * 0.6, sink: 0.4, steps: 2, belly: 0.6, hex: petal, dark: 0.85 });
    for (let i = 0; i < 4; i++) leaf(m, { from: [0, size * 0.05, 0], yaw: i * 1.6, lift: 1.25, long: size * 0.4, wide: size * 0.28, steps: 1, hex: heart, dark: 0.95 });
  });
}

// Tall cactus with arms that bend upwards, some with white flowers on their tops
function saguaro(seed, level) {
  const m = new Model(), r = (n) => hash(n, 5, seed), high = 4.6 + r(1) * 2.6, blooms = r(7) > 0.45 && level < 2;
  const crown = (x, y, z, wide) => {
    for (let i = 0; blooms && i < [9, 4][level]; i++) { const a = i * GOLDEN + r(60 + i), out = wide * (0.45 + 0.4 * r(70 + i)); flower(m, x + Math.cos(a) * out, y + wide * 0.62, z + Math.sin(a) * out, level ? 0.09 : 0.06, 0xf2ecd8); }
  };
  column(m, [[0, -0.4, 0, 0.24], [0.02, high * 0.3, 0, 0.29], [0.05 * r(2), high * 0.7, 0.04, 0.28], [0.08, high, 0.05, 0.2]], { ribs: 16, level, thorns: 0.13, cork: 0.9, seed });
  crown(0.08, high, 0.05, 0.2);
  const arms = Math.floor(r(3) * 4.4);
  for (let i = 0; i < arms; i++) {
    const a = r(4) * 6.28 + i * 2.3 + r(10 + i), y = high * (0.34 + r(20 + i) * 0.24), c = Math.cos(a), s = Math.sin(a), out = 0.62 + r(30 + i) * 0.3, up = 0.9 + r(40 + i) * 1.9;
    column(m, [[c * 0.12, y - 0.02, s * 0.12, 0.12], [c * out * 0.62, y + 0.02, s * out * 0.62, 0.155], [c * out * 0.96, y + 0.24, s * out * 0.96, 0.17], [c * out * 1.04, y + 0.5 + up * 0.5, s * out * 1.04, 0.175], [c * out, y + 0.42 + up, s * out, 0.13]], { ribs: 11, level, thorns: 0.13, seed: seed + i + 1 });
    crown(c * out, y + 0.42 + up, s * out, 0.13);
  }
  return m.geometry();
}

// Round and low, thick with thorns and with a ring of flowers
function barrelCactus(seed, level) {
  const m = new Model();
  for (let i = 0; i < 1 + Math.floor(hash(1, 1, seed) * 3); i++) {
    const a = hash(i, 2, seed) * 6.28, far = i ? 0.44 : 0, r = 0.2 + hash(i, 3, seed) * 0.12, x = Math.cos(a) * far, z = Math.sin(a) * far, top = 0.36 + r * 0.6;
    column(m, [[x, -0.1, z, r * 0.8], [x, 0.18, z, r], [x, top, z, r * 0.88]], { ribs: 17, level, thorns: 0.055, long: 0.05, cork: 0.12, seed: seed + i });
    if (level < 2) for (let k = 0; k < [8, 4][level]; k++) { const b = k * 0.785 + i, out = r * 0.42; flower(m, x + Math.cos(b) * out, top + r * 0.76, z + Math.sin(b) * out, 0.05, [0xe0a02c, 0xd8662e][seed % 2]); }
  }
  return m.geometry();
}

// Flat pads growing out of each other, with fruit and flowers on their edges
function pricklyPear(seed, detail) {
  const m = new Model(), rows = [7, 4, 3][detail], sides = [12, 7, 4][detail];
  const outline = (b, size) => [Math.sin(b) ** 0.8 * size * 0.4 * (0.72 + (1 - Math.cos(b)) / 2 * 0.5), (1 - Math.cos(b)) / 2 * size];
  const pad = (x, y, z, turn, lean, size, level, n) => m.at(x, y, z, () => {
    const first = m.position.length / 3, young = level / 2, last = level >= (detail === 2 ? 1 : 2), base = mixed(mixed(0x66764a, 0x86965a, young).getHex(), 0x97795a, level || n % 2 ? 0 : 0.35).getHex();
    for (let k = 0; k <= rows; k++) {
      const b = k / rows * Math.PI, [w, h] = outline(b, size);
      m.paint(mixed(base, 0x9aa26a, k / rows * 0.4), PAD);
      for (let i = 0; i <= sides; i++) { const a = i / sides * Math.PI * 2, c = Math.cos(a), s = Math.sin(a); m.corner(c * w, h, s * w * 0.2, c * w * 1.2 / size, -Math.cos(b) * 0.5, s, c * w, h); }
    }
    for (let k = 0; k < rows; k++) for (let i = 0; i < sides; i++) { const a = first + k * (sides + 1) + i, b = a + sides + 1; m.index.push(a, b, a + 1, a + 1, b, b + 1); }
    if (!detail) {
      m.paint(PALE, SPINE);
      for (let i = 0; i < 14; i++) {
        const side = i % 2 ? 1 : -1, u = hash(n, i, seed + 3) * 2 - 1, b = 0.5 + hash(i, n, seed + 4) * 2.3, [w, h] = outline(b, size), depth = Math.sqrt(1 - u * u) * w * 0.2;
        for (const way of [-1, 1]) thorn(m, [u * w, h, side * depth], [way * 0.018 + u * 0.02, 0.012 * way + 0.008, side * 0.036], 0.0018);
      }
    }
    if (last && detail < 2 && (!detail || n % 2)) for (let i = 0; i < 1 + n % 4; i++) {
      const [w, h] = outline(2.25 + i * 0.24, size), side = i % 2 ? 1 : -1;
      if (n % 3) m.at(side * w * 0.96, h, 0, () => m.paint(0x8e2f43, { rough: 0.6, wear: 0 }).lathe([[0.008, -0.01], [0.021, 0.02], [0.024, 0.045], [0.016, 0.062], [0, 0.056]], { sides: detail ? 4 : 7 }), { rz: -side * (0.75 - i * 0.18) });
      else flower(m, side * w * 0.96, h, 0, 0.055, 0xe8c247);
    }
    if (!last) for (let i = 0; i < 2 + n % 2; i++) pad((i - 0.7) * size * 0.27, size * (0.84 + 0.1 * (i % 2)), 0, (hash(n, i, seed) - 0.5) * 2.4, (0.6 - i) * 0.75, size * (0.72 + hash(i, n, seed + 1) * 0.14), level + 1, n * 3 + i + 1);
  }, { ry: turn, rz: lean });
  for (let i = 0; i < 4; i++) pad(Math.cos(i * 1.7) * 0.24, -0.06, Math.sin(i * 1.7) * 0.24, hash(i, 7, seed) * 3.1, (hash(i, 8, seed) - 0.5) * 0.8, 0.4 + hash(i, 9, seed) * 0.08, 0, i);
  return m.geometry();
}

// Cholla: a small tree of joints that look furry with pale thorns
function cholla(seed, level) {
  const m = new Model(), r = (a, b) => hash(a, b, seed), look = { rough: 0.9, wear: 0, pattern: 'plant' };
  const joint = (x, y, z, dx, dy, dz, long, wide, depth, n) => {
    const end = [x + dx * long, y + dy * long, z + dz * long], old = depth === 0;
    const stem = tube(m, [[x, y, z, wide * 0.75], [(x + end[0]) / 2, (y + end[1]) / 2, (z + end[2]) / 2, wide], [...end, wide * 0.7]], { sides: [8, 5, 4][level], cuts: [4, 2, 1][level], cap: [2, 1, 1][level], paint: (i, t) => m.paint(old ? mixed(0x4f3d2b, 0x8c8a55, t) : mixed(0x8f9160, 0xc9bd84, level ? 0.55 : 0.2), look) });
    if (!level) {
      m.paint(old ? 0x8d7a58 : 0xe6dbab, SPINE);
      for (let i = 0; i < (old ? 40 : 95); i++) {
        const { p, dir, way } = stem.at(0.03 + r(n, 100 + i) * 0.97, i * GOLDEN, 0.95), up = (r(n, 300 + i) - 0.35) * 1.3, s = 0.026 + r(n, 500 + i) * 0.016;
        thorn(m, p.toArray(), [(dir.x + way.x * up) * s, (dir.y + way.y * up) * s, (dir.z + way.z * up) * s], 0.0026);
      }
    }
    if (depth >= (level === 2 ? 2 : 3)) return;
    for (let i = 0; i < (depth ? 2 : 4); i++) {
      const a = i * (depth ? 3.1 : 1.6) + r(n, 20 + i) * 1.6, out = 0.5 + r(n, 30 + i) * 0.5, rise = 0.55 + r(n, 40 + i) * 0.6, size = Math.hypot(out, rise), t = depth ? 0.95 : 0.6 + i * 0.12;
      joint(x + dx * long * t, y + dy * long * t, z + dz * long * t, Math.cos(a) * out / size, rise / size, Math.sin(a) * out / size, 0.2 + r(n, 50 + i) * 0.13, 0.036, depth + 1, n * 4 + i + 1);
    }
  };
  joint(0, -0.1, 0, 0.05, 1, 0.03, 0.8, 0.055, 0, 0);
  return m.geometry();
}

export { barrelCactus, cholla, flower, pricklyPear, saguaro };
