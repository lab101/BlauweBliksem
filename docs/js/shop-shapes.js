import * as THREE from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { bar, blob, paint } from './motorcycle-model.js';
import { pizzaSlice } from './pizza-model.js';

// Big shapes that hang from a shop front, about 1.4 m tall round their middle and flat sides towards ±z
const HALF = Math.PI / 2;
const box = (w, h, d, x, y, z, hex, glow) => paint(new THREE.BoxGeometry(w, h, d).translate(x, y, z), hex, glow);
const disc = (r, d, x, y, z, hex, glow) => paint(new THREE.CylinderGeometry(r, r, d, 28).rotateX(HALF).translate(x, y, z), hex, glow);
const ring = (r, tube, x, y, z, hex, flat = 1) => paint(new THREE.TorusGeometry(r, tube, 10, 28).scale(1, 1, flat).translate(x, y, z), hex);
const post = (top, bottom, h, y, hex, sides = 24) => paint(new THREE.CylinderGeometry(top, bottom, h, sides).translate(0, y, 0), hex);
const cut = (points, d, hex) => paint(new THREE.ExtrudeGeometry(new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y))),
  { depth: d, bevelEnabled: true, bevelSize: 0.025, bevelThickness: 0.025, bevelSegments: 2 }).translate(0, 0, -d / 2), hex);
const both = (make) => [make(1), make(-1)];
const round = (n, make) => Array.from({ length: n }, (_, i) => make(i / n * Math.PI * 2, i));

const pointed = (n, out, inner) => Array.from({ length: n * 2 }, (_, i) => { const a = i / n * Math.PI, r = i % 2 ? inner : out; return [Math.sin(a) * r, Math.cos(a) * r]; });
const SHAPES = {
  star: () => [cut(pointed(5, 0.78, 0.34), 0.16, 0xffc62e), cut(pointed(5, 0.62, 0.27), 0.22, 0xd8202a), ...round(10, (a, i) => blob(0.05, [1, 1, 2.4], [Math.sin(a) * (i % 2 ? 0.36 : 0.7), Math.cos(a) * (i % 2 ? 0.36 : 0.7), 0], 0xfff3c4, 0.9))],
  statue: () => [box(0.62, 0.3, 0.5, 0, -0.72, 0, 0xb9a98a), post(0.17, 0.32, 0.95, -0.1, 0x6fb5a0, 14), blob(0.15, [1, 1.2, 1], [0, 0.5, 0], 0x6fb5a0), ...[-3, -2, -1, 0, 1, 2, 3].map((i) => bar([Math.sin(i * 0.42) * 0.1, 0.58, 0], [Math.sin(i * 0.42) * 0.34, 0.58 + Math.cos(i * 0.42) * 0.25, 0], 0.024, 0x6fb5a0)),
    bar([0.14, 0.25, 0], [0.32, 0.62, 0], 0.07, 0x6fb5a0), bar([0.32, 0.6, 0], [0.31, 0.82, 0], 0.05, 0xc49a4a), blob(0.1, [1, 1.5, 1], [0.31, 0.95, 0], 0xffc22e, 0.9), box(0.2, 0.34, 0.1, -0.24, 0.15, 0.1, 0x5fa38f)],
  fries: () => [
    ...Array.from({ length: 22 }, (_, i) => paint(new THREE.BoxGeometry(0.085, 0.75, 0.085).rotateZ(((i * 7) % 11 - 5) * 0.05).rotateX(((i * 5) % 9 - 4) * 0.05)
      .translate(((i * 7) % 11 - 5) * 0.075, 0.28 + ((i * 3) % 5) * 0.045, ((i * 5) % 9 - 4) * 0.055), i % 3 ? 0xffc93c : 0xf0ad22)),
    paint(new THREE.CylinderGeometry(0.44, 0.07, 1, 24, 1, true).translate(0, -0.25, 0), 0xf6f1e6), paint(new THREE.CylinderGeometry(0.45, 0.31, 0.38, 24, 1, true).translate(0, 0.07, 0), 0xc4161c),
    blob(0.24, [1.1, 0.5, 1], [0.05, 0.64, 0.05], 0xfff3c4)
  ],
  bonbon: () => [paint(new THREE.CylinderGeometry(0.62, 0.44, 0.4, 24).translate(0, -0.34, 0), 0xd9a441), blob(0.56, [1, 0.8, 1], [0, 0, 0], 0x4a2413), blob(0.13, [1, 1, 1], [0, 0.48, 0], 0xf4e4c8),
    ...round(3, (a) => paint(new THREE.TorusGeometry(0.5, 0.035, 8, 24, Math.PI).rotateY(a / 2).translate(0, -0.04, 0), 0xe9cfa2))],
  slice: () => [pizzaSlice(1.4, 0.24)],
  waffle: () => [box(1.15, 1.2, 0.14, 0, 0, 0, 0xc07a2c), ...[-0.5, -0.17, 0.17, 0.5].flatMap((p) => [box(0.1, 1.25, 0.28, p, 0, 0, 0xe0a04a), box(1.2, 0.1, 0.28, 0, p * 1.06, 0, 0xe0a04a)]),
    blob(0.42, [1.2, 0.55, 0.62], [0, 0.55, 0], 0xfffaf0), blob(0.13, [1, 1.2, 1], [0.12, 0.82, 0], 0xd8202a)],
  cone: () => [post(0.42, 0.03, 1, -0.35, 0xd99a4a, 16), ...[0, 1, 2].map((i) => ring(0.4 - i * 0.12, 0.018, 0, 0, 0, 0xa8682a).rotateX(HALF).translate(0, 0.08 - i * 0.28, 0)),
    blob(0.46, [1, 0.8, 1], [0, 0.3, 0], 0xf79ab8), blob(0.36, [1, 0.85, 1], [0, 0.66, 0], 0xfff4dc), blob(0.11, [1, 1, 1], [0, 1, 0], 0xd8202a)],
  donut: () => [ring(0.45, 0.25, 0, 0, 0, 0xd59a55), ring(0.45, 0.235, 0, 0, 0.05, 0xf26aa8), ring(0.45, 0.235, 0, 0, -0.05, 0xf26aa8),
    ...both((s) => mergeGeometries(round(16, (a, i) => paint(new THREE.CapsuleGeometry(0.02, 0.07, 3, 6).rotateZ(a * 3).translate(Math.cos(a) * (0.4 + (i % 3) * 0.06), Math.sin(a) * (0.4 + (i % 3) * 0.06), s * 0.29), [0xffffff, 0xffe14d, 0x54d0e8][i % 3]))))],
  pole: () => {
    const stripes = Array.from({ length: 48 }, (_, i) => paint(new THREE.CylinderGeometry(0.222, 0.222, 0.075, 8, 1, true, i * 0.42, 1.05).translate(0, -0.5 + i * 0.0213, 0), i % 2 ? 0xd3202a : 0xd3202a));
    const blue = Array.from({ length: 48 }, (_, i) => paint(new THREE.CylinderGeometry(0.222, 0.222, 0.075, 8, 1, true, i * 0.42 + Math.PI, 1.05).translate(0, -0.5 + i * 0.0213, 0), 0x1f4fb0));
    return [post(0.215, 0.215, 1.06, 0, 0xffffff), ...stripes, ...blue, post(0.27, 0.27, 0.14, 0.6, 0xc9ced2), post(0.27, 0.27, 0.14, -0.6, 0xc9ced2), blob(0.23, [1, 1, 1], [0, 0.78, 0], 0xf4f7f8, 0.3), blob(0.18, [1, 1, 1], [0, -0.7, 0], 0xc9ced2)];
  },
  glasses: () => [...both((s) => ring(0.36, 0.055, s * 0.45, 0, 0, 0x14161a)), ...both((s) => disc(0.35, 0.03, s * 0.45, 0, 0, 0x6fc0d8)), bar([-0.12, 0.08, 0], [0.12, 0.08, 0], 0.045, 0x14161a)],
  tooth: () => [blob(0.5, [1, 0.8, 0.72], [0, 0.2, 0], 0xfbfdfb), ...both((s) => blob(0.26, [1, 1.1, 0.95], [s * 0.24, 0.42, 0], 0xfbfdfb)), ...both((s) => paint(new THREE.ConeGeometry(0.24, 0.85, 16).rotateX(Math.PI).rotateZ(s * -0.12).translate(s * 0.24, -0.38, 0), 0xf3f5ee))],
  flower: () => [bar([0, -0.8, 0], [0, 0.2, 0], 0.045, 0x2f7d32), ...round(7, (a) => blob(0.24, [1, 1, 0.5], [Math.cos(a) * 0.34, 0.3 + Math.sin(a) * 0.34, 0], 0xf0508c)), blob(0.21, [1, 1, 0.9], [0, 0.3, 0], 0xffd23c), ...both((s) => blob(0.24, [1, 0.4, 0.3], [s * 0.24, -0.42, 0], 0x3f9a3f))],
  fish: () => [blob(0.5, [1.35, 0.72, 0.42], [0.1, 0, 0], 0x2f8fc4), blob(0.45, [1.3, 0.5, 0.45], [0.12, -0.1, 0], 0xdfeef4), cut([[-0.5, 0], [-0.98, 0.42], [-0.86, 0], [-0.98, -0.42]], 0.1, 0x1d6fa4), cut([[-0.2, 0.3], [0.1, 0.58], [0.3, 0.3]], 0.07, 0x1d6fa4), blob(0.07, [1, 1, 4.6], [0.52, 0.08, 0], 0x101417)],
  pretzel: () => [paint(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[-0.32, -0.52, 0.06], [0.1, -0.1, 0.06], [0.55, 0.28, 0], [0.3, 0.58, 0], [0, 0.22, 0], [-0.3, 0.58, 0], [-0.55, 0.28, 0], [-0.1, -0.1, -0.06], [0.32, -0.52, -0.06]]
    .map((p) => new THREE.Vector3(...p))), 60, 0.11, 10), 0xa65a1e), ring(0.62, 0.11, 0, 0.02, 0, 0xa65a1e), ...round(14, (a) => box(0.05, 0.05, 0.27, Math.cos(a) * 0.62, 0.02 + Math.sin(a) * 0.62, 0, 0xfff8e6))],
  cup: () => [post(0.56, 0.36, 0.72, 0, 0xf4ede0), post(0.5, 0.5, 0.02, 0.36, 0x4a2814), ring(0.22, 0.06, 0.62, 0.02, 0, 0xf4ede0), paint(new THREE.CylinderGeometry(0.8, 0.6, 0.08, 28).translate(0, -0.42, 0), 0xd8cdb8), ...[-0.2, 0.05, 0.28].map((x, i) => bar([x, 0.5, 0], [x + 0.08, 0.85 + i * 0.06, 0], 0.03, 0xffffff))],
  burger: () => [blob(0.66, [1, 0.6, 1], [0, 0.2, 0], 0xd68a3a), post(0.7, 0.7, 0.07, 0.12, 0x5fae3a, 11), post(0.66, 0.66, 0.06, 0.04, 0xffc832, 4), post(0.66, 0.66, 0.18, -0.09, 0x4f2614), post(0.67, 0.67, 0.05, -0.2, 0xd23a26), post(0.65, 0.56, 0.24, -0.34, 0xd68a3a),
    ...round(10, (a, i) => blob(0.035, [1, 0.6, 1.6], [Math.cos(a) * (0.2 + (i % 2) * 0.2), 0.57 - (i % 2) * 0.09, Math.sin(a) * (0.2 + (i % 2) * 0.2)], 0xfff0c8))],
  lollipop: () => [bar([0, -0.95, 0], [0, 0, 0], 0.04, 0xffffff), disc(0.55, 0.18, 0, 0.32, 0, 0xffffff), ...[0.46, 0.3, 0.14].map((r, i) => ring(r, 0.075, 0, 0.32, 0, [0xf04a90, 0x9a4be0, 0xf04a90][i], 1.5))],
  blocks: () => [box(0.62, 0.62, 0.62, -0.32, -0.32, 0, 0xd6232b), box(0.62, 0.62, 0.62, 0.34, -0.32, 0, 0x1f62c4), box(0.62, 0.62, 0.62, 0, 0.32, 0, 0xffcb1f), disc(0.18, 0.66, -0.32, -0.32, 0, 0xffffff), box(0.3, 0.3, 0.66, 0.34, -0.32, 0, 0xffffff), box(0.1, 0.36, 0.66, 0, 0.32, 0, 0xffffff), box(0.36, 0.1, 0.66, 0, 0.32, 0, 0xffffff)],
  guitar: () => [disc(0.42, 0.2, 0, -0.5, 0, 0xc4391d), disc(0.31, 0.2, 0, -0.08, 0, 0xc4391d), disc(0.13, 0.22, 0, -0.18, 0, 0x1a1210), box(0.11, 1, 0.14, 0, 0.55, 0, 0x3a2013), box(0.22, 0.26, 0.12, 0, 1.12, 0, 0x1a1210), box(0.26, 0.07, 0.24, 0, -0.62, 0, 0x1a1210), box(0.05, 1.5, 0.235, 0, 0.12, 0, 0xe4e0d0)],
  disc: () => [disc(0.72, 0.06, 0, 0, 0, 0x101012), ...[0.62, 0.5, 0.38].map((r) => ring(r, 0.034, 0, 0, 0, 0x2c2c30)), disc(0.25, 0.09, 0, 0, 0, 0xd3432b), disc(0.05, 0.11, 0, 0, 0, 0xf2ebdc)],
  book: () => [box(1, 1.3, 0.3, 0, 0, 0, 0x7a1f1c), box(0.94, 1.2, 0.24, 0.05, 0, 0, 0xf4ead0), box(0.8, 0.1, 0.32, 0, 0.35, 0, 0xe4c57e), box(0.5, 0.07, 0.32, 0, 0.18, 0, 0xe4c57e), disc(0.17, 0.32, 0, -0.25, 0, 0xe4c57e)],
  bone: () => [paint(new THREE.CapsuleGeometry(0.15, 0.9, 6, 14).rotateZ(HALF), 0xf7f1e2), ...both((s) => blob(0.25, [1, 1, 0.8], [s * 0.6, 0.18, 0], 0xf7f1e2)), ...both((s) => blob(0.25, [1, 1, 0.8], [s * 0.6, -0.18, 0], 0xf7f1e2))],
  hat: () => [paint(new THREE.CylinderGeometry(0.75, 0.75, 0.07, 30).translate(0, -0.4, 0), 0x17171a), post(0.5, 0.43, 0.85, 0.02, 0x17171a), post(0.455, 0.445, 0.17, -0.27, 0xb3202a)],
  diamond: () => [paint(new THREE.CylinderGeometry(0.4, 0.68, 0.28, 8).translate(0, 0.36, 0), 0xbdf0ff, 0.15), paint(new THREE.ConeGeometry(0.68, 0.85, 8).rotateX(Math.PI).translate(0, -0.2, 0), 0x7fd6f2, 0.15)],
  clock: () => [disc(0.7, 0.22, 0, 0, 0, 0x2a1810), disc(0.6, 0.26, 0, 0, 0, 0xfbf5e4, 0.2), box(0.06, 0.42, 0.3, 0, 0.17, 0, 0x111111), box(0.34, 0.06, 0.3, 0.14, 0, 0, 0x111111), ...round(12, (a) => box(0.05, 0.05, 0.29, Math.cos(a) * 0.5, Math.sin(a) * 0.5, 0, 0x111111))],
  hammer: () => [box(0.14, 1.25, 0.14, 0, -0.18, 0, 0xc98a45), box(0.74, 0.28, 0.24, 0.05, 0.52, 0, 0x7d868c), post(0.17, 0.17, 0.12, 0, 0x5f676c).rotateZ(HALF).translate(-0.4, 0.52, 0)],
  key: () => [ring(0.33, 0.09, 0, 0.45, 0, 0xe0b03a), box(0.15, 0.95, 0.15, 0, -0.32, 0, 0xe0b03a), box(0.32, 0.13, 0.14, 0.2, -0.7, 0, 0xe0b03a), box(0.24, 0.12, 0.14, 0.16, -0.45, 0, 0xe0b03a)],
  wheel: () => [ring(0.65, 0.06, 0, 0, 0, 0x17181a), ring(0.57, 0.03, 0, 0, 0, 0xd5dadd), ...round(12, (a) => bar([0, 0, 0], [Math.cos(a) * 0.57, Math.sin(a) * 0.57, 0], 0.012, 0xd5dadd)), disc(0.09, 0.24, 0, 0, 0, 0x118a55)],
  cross: () => [box(0.42, 1.25, 0.2, 0, 0, 0, 0x14b45a, 0.8), box(1.25, 0.42, 0.2, 0, 0, 0, 0x14b45a, 0.8)],
  cheese: () => [cut([[-0.75, -0.35], [0.7, -0.35], [0.7, 0.42], [-0.75, -0.05]], 0.5, 0xffc52e), ...[[0.4, 0.05, 0.13], [0, -0.15, 0.1], [0.45, -0.22, 0.07], [-0.4, -0.16, 0.07]].map(([x, y, r]) => disc(r, 0.57, x, y, 0, 0xd9920e))],
  beer: () => [post(0.38, 0.33, 1, -0.12, 0xf0a81c), ...round(8, (a) => bar([Math.cos(a) * 0.35, -0.58, Math.sin(a) * 0.35], [Math.cos(a) * 0.39, 0.36, Math.sin(a) * 0.39], 0.035, 0xffd870)), ...round(6, (a) => blob(0.21, [1, 0.8, 1], [Math.cos(a) * 0.24, 0.46, Math.sin(a) * 0.24], 0xfffaf0)), blob(0.26, [1, 0.8, 1], [0, 0.56, 0], 0xfffaf0), ring(0.26, 0.06, 0.45, -0.12, 0, 0xffe6a0)],
  bagel: () => [ring(0.45, 0.26, 0, 0, 0, 0xc98336), ...both((s) => mergeGeometries(round(18, (a, i) => blob(0.03, [1.4, 1, 1], [Math.cos(a) * (0.38 + (i % 3) * 0.08), Math.sin(a) * (0.38 + (i % 3) * 0.08), s * 0.25], 0xfff2cc))))],
  hotdog: () => [...both((s) => paint(new THREE.CapsuleGeometry(0.25, 0.95, 6, 16).rotateZ(HALF).translate(0, -0.1, s * 0.17), 0xd9974a)), paint(new THREE.CapsuleGeometry(0.17, 1.3, 6, 16).rotateZ(HALF).translate(0, 0.12, 0), 0xb0402a),
    ...Array.from({ length: 9 }, (_, i) => bar([-0.6 + i * 0.13, 0.28, i % 2 ? 0.1 : -0.1], [-0.47 + i * 0.13, 0.28, i % 2 ? -0.1 : 0.1], 0.035, 0xffcc1c))],
  pawn: () => [box(1.1, 0.07, 0.07, 0, 0.62, 0, 0xc9982c), ...[[-0.45, 0.2], [0.45, 0.2], [0, -0.2]].flatMap(([x, y]) => [bar([x, 0.62, 0], [x, y, 0], 0.03, 0xc9982c), blob(0.3, [1, 1, 1], [x, y, 0], 0xf0b824)])],
  sax: () => [paint(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[-0.5, 0.75, 0], [-0.3, 0.82, 0], [-0.15, 0.6, 0], [-0.05, -0.35, 0], [0.18, -0.68, 0], [0.42, -0.42, 0], [0.45, -0.1, 0]].map((p) => new THREE.Vector3(...p))), 40, 0.09, 12), 0xe8b030),
    paint(new THREE.CylinderGeometry(0.32, 0.1, 0.42, 20, 1, true).translate(0.46, 0.08, 0), 0xe8b030), ...[0.35, 0.15, -0.05, -0.25].map((y) => disc(0.06, 0.28, -0.1, y, 0, 0xfff0c0))],
  cactus: () => [post(0.38, 0.28, 0.42, -0.6, 0xb5673c), paint(new THREE.CapsuleGeometry(0.22, 0.85, 6, 12).translate(0, 0.12, 0), 0x3c9a4c), ...both((s) => mergeGeometries([bar([0, 0.02 + s * 0.1, 0], [s * 0.46, 0.02 + s * 0.1, 0], 0.1, 0x3c9a4c), paint(new THREE.CapsuleGeometry(0.1, 0.32, 5, 10).translate(s * 0.46, 0.2 + s * 0.1, 0), 0x3c9a4c)])), blob(0.12, [1, 0.8, 1], [0, 0.8, 0], 0xf0508c)]
};

const OUT = 1.05, ROD = 1.02; // m from the wall, and up to the arm it hangs from

// A shape with the arm that carries it, for a wall at z = 0; its flat sides face up and down the street
function shopShape(name) {
  const parts = SHAPES[name]().map((g) => (g.index ? g.toNonIndexed() : g));
  for (const g of parts) g.deleteAttribute('uv');
  const body = mergeGeometries(parts).rotateY(HALF).translate(0, 0, OUT);
  return mergeGeometries([body, box(0.3, 0.5, 0.06, 0, ROD, 0.03, 0x1b1c1f), bar([0, ROD, 0], [0, ROD, OUT + 0.15], 0.035, 0x1b1c1f),
    bar([0, ROD - 0.2, 0], [0, ROD, 0.5], 0.022, 0x1b1c1f), bar([0, ROD - 0.5, OUT], [0, ROD, OUT], 0.022, 0x1b1c1f)]);
}

const SHAPE_NAMES = Object.keys(SHAPES);

export { shopShape, SHAPE_NAMES };
