import * as THREE from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { mulberry32 } from './random.js';

// Rubbish and the bins it comes from. Every shape lies flat, y up, with its colours in the corners
const tone = new THREE.Color();

// paint: a hex colour, or (x, y, z) => hex
function painted(shape, paint) {
  const flat = shape.index ? shape.toNonIndexed() : shape, { position } = flat.attributes, colors = new Float32Array(position.count * 3), clean = new THREE.BufferGeometry();
  for (let i = 0; i < position.count; i++) tone.set(typeof paint === 'function' ? paint(position.getX(i), position.getY(i), position.getZ(i)) : paint).toArray(colors, i * 3);
  clean.setAttribute('position', position);
  clean.setAttribute('normal', flat.attributes.normal);
  clean.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return clean;
}

// Moves every corner with bend(point), and shades it anew
function bent(shape, bend) {
  const { position } = shape.attributes, p = new THREE.Vector3();
  for (let i = 0; i < position.count; i++) {
    bend(p.fromBufferAttribute(position, i));
    position.setXYZ(i, p.x, p.y, p.z);
  }
  shape.computeVertexNormals();
  return shape;
}

const sheet = (w, d, nx, nz) => new THREE.PlaneGeometry(w, d, nx, nz).rotateX(-Math.PI / 2);

function crumpled(seed, r, paint) {
  const roll = mulberry32(seed), dents = new Map();
  return painted(bent(new THREE.IcosahedronGeometry(r, 2), (p) => {
    const k = p.toArray().map((v) => Math.round(v * 1000)).join();
    if (!dents.has(k)) dents.set(k, 0.7 + roll() * 0.45);
    p.multiplyScalar(dents.get(k));
  }), paint);
}

const cloth = (p, height) => { p.y = height * (Math.sin(p.x * 17 + p.z * 5) * 0.5 + Math.sin(p.z * 21 - p.x * 8) * 0.35 + 0.8); };

const TRASH = {
  banana: () => {
    const parts = [];
    for (let k = 0; k < 4; k++) {
      const peel = bent(sheet(0.05, 0.17, 2, 7).translate(0, 0, 0.085), (p) => {
        const t = p.z / 0.17;
        p.x *= 0.45 + Math.sin(Math.PI * Math.min(1, t * 1.05)) * 0.75;
        p.y = 0.045 + Math.sin(t * 2.6) * 0.035 - t * 0.055 + Math.abs(p.x) * 0.35;
      });
      parts.push(painted(peel.rotateY(k * 1.57 + (k % 2) * 0.35), (x, y, z) => (Math.hypot(x, z) > 0.145 ? 0x5a4016 : 0xf2c81e)));
    }
    parts.push(painted(new THREE.CylinderGeometry(0.008, 0.017, 0.055, 7).translate(0, 0.075, 0), 0x7a6420));
    return mergeGeometries(parts);
  },
  rag: () => painted(bent(sheet(0.5, 0.4, 14, 12), (p) => { cloth(p, 0.022); p.x += Math.sin(p.z * 13) * 0.02; }), (x, y, z) => ((Math.floor(x * 14 + 50) + Math.floor(z * 14 + 50)) % 2 ? 0xf1ece0 : 0xc23a36)),
  shirt: () => {
    const s = new THREE.Shape();
    for (const [i, [x, y]] of [[-0.19, -0.27], [0.19, -0.27], [0.19, 0.1], [0.3, 0.02], [0.37, 0.12], [0.19, 0.27], [0.08, 0.28], [0, 0.23], [-0.08, 0.28], [-0.19, 0.27], [-0.37, 0.12], [-0.3, 0.02], [-0.19, 0.1]].entries()) s[i ? 'lineTo' : 'moveTo'](x, y);
    // Cut out of a fine sheet, so that it can fold
    const grid = sheet(0.76, 0.58, 26, 20).toNonIndexed(), { position } = grid.attributes, outline = s.getPoints(), kept = [];
    const inside = (x, z) => outline.reduce((odd, a, i) => { const b = outline[(i + 1) % outline.length]; return (a.y > z) !== (b.y > z) && x < (b.x - a.x) * (z - a.y) / (b.y - a.y) + a.x ? !odd : odd; }, false);
    for (let i = 0; i < position.count; i += 3) {
      const x = (position.getX(i) + position.getX(i + 1) + position.getX(i + 2)) / 3, z = (position.getZ(i) + position.getZ(i + 1) + position.getZ(i + 2)) / 3;
      if (inside(x, z)) for (let k = 0; k < 3; k++) kept.push(position.getX(i + k), 0, position.getZ(i + k));
    }
    const shape = new THREE.BufferGeometry();
    shape.setAttribute('position', new THREE.Float32BufferAttribute(kept, 3));
    return painted(bent(shape, (p) => cloth(p, 0.026)), (x, y, z) => (Math.floor(z * 22 + 50) % 2 ? 0x2f5f9e : 0xe9ecef));
  },
  sock: () => painted(bent(sheet(0.09, 0.34, 4, 12), (p) => { p.x += Math.max(0, p.z - 0.05) ** 2 * 3.2; cloth(p, 0.018); }), (x, y, z) => (z < -0.12 || z > 0.12 ? 0xe07a2c : 0x6d8f5a)),
  rope: () => {
    const points = Array.from({ length: 16 }, (_, i) => { const t = i / 15; return new THREE.Vector3(Math.sin(t * 9) * 0.13 * (1 - t * 0.4), 0.014, (t - 0.5) * 0.72 + Math.cos(t * 7) * 0.05); });
    return painted(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 64, 0.011, 6), (x, y, z) => (Math.floor((x + z) * 60 + 200) % 2 ? 0xb8925c : 0xd2b27c));
  },
  news: () => painted(bent(sheet(0.42, 0.3, 8, 6), (p) => { p.y = 0.02 + Math.abs(p.x) * 0.12 + Math.sin(p.z * 14) * 0.012; }), (x, y, z) => (z < -0.1 ? 0x3b3c3e : Math.floor(z * 40 + 50) % 2 ? 0xd9d5c8 : 0xb7b3a8)),
  cup: () => mergeGeometries([
    painted(new THREE.CylinderGeometry(0.045, 0.033, 0.13, 14).rotateZ(Math.PI / 2).translate(0, 0.045, 0), (x) => (Math.abs(x) < 0.03 ? 0xb5432f : 0xf4f1ea)),
    painted(new THREE.CylinderGeometry(0.049, 0.049, 0.014, 14).rotateZ(Math.PI / 2).translate(-0.068, 0.045, 0), 0xe4e4e4), painted(new THREE.CylinderGeometry(0.004, 0.004, 0.1, 6).rotateZ(1.3).translate(-0.12, 0.055, 0.01), 0x2f8f5b)
  ]),
  can: () => painted(new THREE.CylinderGeometry(0.033, 0.033, 0.118, 14, 3).rotateZ(Math.PI / 2).translate(0, 0.034, 0), (x) => (Math.abs(x) > 0.05 ? 0xb9bec2 : 0x2a7f9e)),
  bottle: () => painted(new THREE.LatheGeometry([[0, 0], [0.034, 0], [0.035, 0.14], [0.013, 0.19], [0.013, 0.24], [0, 0.24]].map(([r, y]) => new THREE.Vector2(r, y)), 12).translate(0, -0.12, 0).rotateZ(Math.PI / 2).translate(0, 0.036, 0), (x) => (Math.abs(x + 0.02) < 0.05 ? 0xe8dfc4 : 0x2c5a34)),
  pizza: () => mergeGeometries([painted(new THREE.BoxGeometry(0.34, 0.04, 0.34).translate(0, 0.021, 0), 0xc9a878), painted(new THREE.CircleGeometry(0.11, 20).rotateX(-Math.PI / 2).translate(0, 0.043, 0), 0xb8322a), painted(new THREE.CircleGeometry(0.075, 3).rotateX(-Math.PI / 2).translate(0, 0.045, 0), 0xf2c063)]),
  paper: () => crumpled(5, 0.055, 0xefece4),
  bag: () => crumpled(9, 0.17, (x, y) => (y > 0.1 ? 0x2c2d31 : 0x16171a))
};

// A bin of steel strips with a bag in it, 0.92 m high
function basket(green, slats) {
  const parts = [];
  for (let i = 0; i < slats; i++) {
    const strip = new THREE.BoxGeometry(0.034, 0.86, 0.008).rotateX(0.075).translate(0, 0.49, 0.285).rotateY(i / slats * Math.PI * 2);
    parts.push(painted(strip, green));
  }
  for (const [r, y, w] of [[0.255, 0.07, 0.014], [0.275, 0.36, 0.009], [0.297, 0.64, 0.009], [0.318, 0.92, 0.019]]) parts.push(painted(new THREE.TorusGeometry(r, w, 5, 24).rotateX(Math.PI / 2).translate(0, y, 0), green));
  parts.push(painted(new THREE.CylinderGeometry(0.27, 0.225, 0.8, 16, 1, true).translate(0, 0.48, 0), 0x141517), painted(new THREE.CylinderGeometry(0.225, 0.2, 0.05, 16).translate(0, 0.07, 0), 0x141517));
  // The bag folded over the rim
  parts.push(painted(bent(new THREE.CylinderGeometry(0.334, 0.34, 0.13, 32, 2, true).translate(0, 0.875, 0), (p) => { const k = 1 + Math.sin(Math.atan2(p.x, p.z) * 11) * 0.02; p.x *= k; p.z *= k; }), 0x1b1c20));
  return mergeGeometries(parts);
}

// A ribbed metal can with a lid and two grips
function can(steel, dark) {
  const parts = [], rings = [[0.235, 0.02], [0.25, 0.7]];
  const side = bent(new THREE.CylinderGeometry(0.262, 0.235, 0.7, 48, 5, true).translate(0, 0.37, 0), (p) => { const k = 1 + (Math.round(Math.atan2(p.x, p.z) / (Math.PI / 24)) % 2 ? 0.022 : 0); p.x *= k; p.z *= k; });
  parts.push(painted(side, (x, y, z) => (y < 0.17 ? dark : steel)));
  for (const [r, y] of rings) parts.push(painted(new THREE.TorusGeometry(r + 0.012, 0.011, 5, 28).rotateX(Math.PI / 2).translate(0, y, 0), dark));
  // The lid sits a little askew
  const lid = [new THREE.CylinderGeometry(0.283, 0.287, 0.05, 28), new THREE.SphereGeometry(0.28, 24, 5, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.24, 1).translate(0, 0.024, 0), new THREE.TorusGeometry(0.055, 0.01, 5, 12, Math.PI).translate(0, 0.085, 0)];
  for (const shape of lid) parts.push(painted(shape.rotateX(0.06).rotateZ(-0.05).translate(0.012, 0.745, 0), steel));
  for (const s of [-1, 1]) parts.push(painted(new THREE.TorusGeometry(0.06, 0.009, 5, 12, Math.PI).rotateZ(Math.PI).rotateY(Math.PI / 2).translate(s * 0.27, 0.56, 0), dark));
  return mergeGeometries(parts);
}

// A plastic bin on two wheels, 1.05 m high, its lid towards +z
function wheelie(hex, lidHex) {
  const parts = [], box = (w, h, d, x, y, z, color, tilt = 0) => parts.push(painted(new THREE.BoxGeometry(w, h, d).rotateX(tilt).translate(x, y, z), color));
  const tub = bent(new THREE.BoxGeometry(0.56, 0.86, 0.6, 1, 4, 1).translate(0, 0.53, 0), (p) => { const k = 0.78 + (p.y - 0.1) * 0.255; p.x *= k; p.z = p.z * k - 0.02; });
  parts.push(painted(tub, hex));
  box(0.6, 0.05, 0.64, 0, 0.965, -0.01, hex);
  box(0.6, 0.045, 0.66, 0, 1.01, 0.01, lidHex, 0.05);
  box(0.4, 0.03, 0.4, 0, 1.045, 0, lidHex, 0.05);
  parts.push(painted(new THREE.CylinderGeometry(0.018, 0.018, 0.46, 8).rotateZ(Math.PI / 2).translate(0, 0.98, -0.37), 0x17181a));
  for (const s of [-1, 1]) {
    box(0.03, 0.05, 0.1, s * 0.2, 0.975, -0.34, hex);
    parts.push(painted(new THREE.CylinderGeometry(0.1, 0.1, 0.05, 18).rotateZ(Math.PI / 2).translate(s * 0.25, 0.1, -0.2), 0x121314));
    box(0.02, 0.5, 0.012, s * 0.1, 0.55, 0.262, hex, 0.12);
  }
  box(0.2, 0.13, 0.008, 0, 0.72, 0.278, 0xe8e6de, 0.12);
  return mergeGeometries(parts);
}

// Full garbage bags with tied necks, thrown on a pile
function bags(list) {
  return mergeGeometries(list.flatMap(([x, y, z, r, seed, hex, tip]) => {
    const roll = mulberry32(seed), lumps = Array.from({ length: 7 }, () => [new THREE.Vector3(roll() - 0.5, roll() - 0.5, roll() - 0.5).normalize(), 0.06 + roll() * 0.1]);
    const sack = bent(new THREE.SphereGeometry(r, 26, 18), (p) => {
      const way = p.clone().normalize();
      let k = 0.94 + Math.sin(way.x * 11 + way.y * 6 + seed) * 0.018 + Math.sin(way.z * 14 - way.y * 9) * 0.016;
      for (const [to, much] of lumps) k += Math.max(0, way.dot(to) - 0.55) * much;
      p.multiplyScalar(k);
      p.y = p.y < -r * 0.62 ? -r * 0.62 : p.y * 0.92;
    });
    const neck = new THREE.ConeGeometry(r * 0.24, r * 0.4, 9, 2, true).rotateX(Math.PI).translate(0, r * 0.98, 0), knot = new THREE.TorusGeometry(r * 0.1, r * 0.035, 5, 10).rotateX(Math.PI / 2).translate(0, r * 0.88, 0);
    return [painted(sack, (px, py) => (py > r * 0.4 ? hex[1] : hex[0])), painted(neck, hex[1]), painted(knot, 0xb98a2e)].map((g) => { const m = g.clone(); m.rotateX(tip).rotateY(seed); m.translate(x, y + r * 0.6, z); return m; });
  }));
}
const BLACK = [0x141517, 0x212327], CLEAR = [0x9fb2bd, 0xb9c8d0], WHITE = [0xc9c8c2, 0xdcdbd5];

const BINS = {
  basket: () => basket(0x1f4a35, 20),
  steel: () => basket(0x4d5357, 14),
  can: () => can(0x8f979b, 0x5f676b),
  canDark: () => can(0x5d6266, 0x6b4a34),
  wheelie: () => wheelie(0x24452f, 0x1b3324),
  wheelieGrey: () => wheelie(0x4a4e52, 0x35393d),
  wheelieBlue: () => wheelie(0x274d7d, 0x1c3a61),
  bags: () => bags([[-0.24, 0, 0.05, 0.31, 3, BLACK, 0.1], [0.27, 0, -0.08, 0.28, 8, BLACK, -0.2], [0.05, 0, 0.36, 0.23, 14, CLEAR, 0.3], [0.03, 0.3, -0.02, 0.25, 21, BLACK, 0.4]]),
  bagsSmall: () => bags([[-0.13, 0, 0, 0.27, 5, WHITE, 0.15], [0.26, 0, 0.1, 0.24, 11, BLACK, -0.35]])
};
const HEIGHT = { basket: 1, steel: 1, can: 0.85, canDark: 0.85, wheelie: 1.06, wheelieGrey: 1.06, wheelieBlue: 1.06, bags: 0.75, bagsSmall: 0.5 };

// What sticks out of a basket
function heapShape(full) {
  const parts = [painted(new THREE.SphereGeometry(0.29, 14, 5, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.35, 1).translate(0, 0.83, 0), 0x1a1b1e)];
  const lay = (kind, x, y, z, turn, tilt, size = 1) => parts.push(TRASH[kind]().scale(size, size, size).rotateX(tilt).rotateY(turn).translate(x, y, z));
  if (!full) {
    lay('cup', 0.1, 0.92, -0.05, 0.6, 0);
    lay('paper', -0.09, 0.93, 0.07, 0, 0, 1.1);
    return mergeGeometries(parts);
  }
  lay('pizza', -0.08, 0.93, 0.02, 0.5, 0.75);
  lay('cup', 0.13, 0.95, 0.08, 1.9, 0);
  lay('banana', 0.05, 0.93, -0.14, 0.4, 0.2);
  lay('paper', 0.17, 0.95, -0.06, 0, 0, 1.2);
  lay('news', -0.15, 0.94, -0.12, 2.2, -0.5, 0.8);
  lay('can', 0.0, 0.96, 0.17, 0.7, 0.3);
  lay('bottle', -0.02, 0.99, 0.0, 1.2, 0.4);
  return mergeGeometries(parts);
}

const trashMaterial = () => new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.72, side: THREE.DoubleSide });

export { TRASH, BINS, HEIGHT, heapShape, trashMaterial };
