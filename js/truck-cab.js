import * as THREE from 'three/webgpu';
import { LAMP, box, part } from './fleet-shapes.js';
import { mesh, mix, pill, rod, skinPlates, steps, tube } from './skin-plates.js';

// The cab of the large trucks: a skin that bends round the front, and everything on it laid along that skin.
// A place on it is (a, y): metres round the front from its middle (left is +), and height.
const REAR = 2.32, WHEEL = 2.9, HUB = 0.56, ARCH = 0.62;
const HALF = 1.2, ROUND = 0.36, POWER = 4.2;
const DARK = 0x141518, PLASTIC = 0x24262a, SEAM = 0x0a0a0b, SILVER = 0xc9cdd0, GLASS = 0x0d1317, AMBER = 0xff9a1a, LENS = 0xf4f4ee;

const ease = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
// How far forward and how wide the cab is, by height
const nose = (y) => 4.36 - 0.05 * ease(1.0, 0.45, y) - 0.29 * Math.max(0, (y - 1.6) / 1.25) ** 1.25 - 0.34 * Math.max(0, (y - 2.84) / 0.26) ** 2;
const width = (y) => 1 - 0.05 * Math.max(0, (y - 1.65) / 1.35) - 0.12 * Math.max(0, (y - 2.86) / 0.24) ** 2.2;

// Round the corner seen from above: [length so far, x, z behind the nose]
const bend = (() => {
  const list = [[0, 0, 0]];
  for (let i = 1; i <= 90; i++) {
    const t = i / 90 * Math.PI / 2, x = HALF * Math.sin(t) ** (2 / POWER), z = ROUND * (1 - Math.max(0, Math.cos(t)) ** (2 / POWER)), [far, px, pz] = list.at(-1);
    list.push([far + Math.hypot(x - px, z - pz), x, z]);
  }
  return list;
})();
const CORNER = bend.at(-1)[0];

function spot(a, y) {
  const far = Math.abs(a), side = Math.sign(a) || 1;
  if (far >= CORNER) return new THREE.Vector3(side * HALF * width(y), y, nose(y) - ROUND - (far - CORNER));
  let i = 1;
  while (bend[i][0] < far) i++;
  const [f0, x0, z0] = bend[i - 1], [f1, x1, z1] = bend[i], t = (far - f0) / (f1 - f0);
  return new THREE.Vector3(side * mix(x0, x1, t) * width(y), y, nose(y) - mix(z0, z1, t));
}
const along = (z, y = 1.6) => CORNER + nose(y) - ROUND - z; // the `a` of a place on the side

const { lifted, tile, round } = skinPlates(spot);

function skin(tint) {
  const parts = [], wrap = (y, from) => { const far = along(from, y); return [...steps(-far, -CORNER, 8), ...steps(-CORNER, CORNER, 40).slice(1), ...steps(CORNER, far, 8).slice(1)].map((a) => spot(a, y)); };
  const top = HUB + ARCH, over = (y) => WHEEL + Math.sqrt(Math.max(0, ARCH * ARCH - (y - HUB) ** 2));
  parts.push(part(mesh(steps(0.52, top, 16).map((y) => wrap(y, over(y)))), tint));
  parts.push(part(mesh([...steps(top, 2.84, 18), ...steps(2.84, 3.1, 8).slice(1)].map((y) => wrap(y, REAR))), tint));
  // Roof, the panel behind the wheel, the back wall
  const edge = wrap(3.1, REAR);
  parts.push(part(mesh([edge, edge.map((p) => new THREE.Vector3(p.x * 0.4, 3.125, mix(REAR, p.z, 0.6))), edge.map((p) => new THREE.Vector3(0, 3.128, mix(REAR, p.z, 0.4)))]), tint));
  for (const s of [-1, 1]) {
    const rows = steps(0.9, top, 10).map((y) => [WHEEL - Math.sqrt(Math.max(0, ARCH * ARCH - (y - HUB) ** 2)), REAR].map((z) => new THREE.Vector3(s * HALF * width(y), y, z)));
    parts.push(part(mesh(s > 0 ? rows : rows.map((r) => r.reverse())), tint));
    // Wheel arch: the lip, and the well behind it
    const lip = new THREE.TorusGeometry(ARCH + 0.02, 0.045, 8, 30, Math.PI * 1.06).rotateZ(-0.09).rotateY(Math.PI / 2).translate(s * (HALF - 0.01), HUB, WHEEL);
    parts.push(part(lip, PLASTIC, LAMP.matt));
    const well = new THREE.CylinderGeometry(ARCH, ARCH, 0.5, 18, 1, true, 0, Math.PI).rotateZ(Math.PI / 2).rotateX(-Math.PI / 2).scale(-1, 1, 1).translate(s * 0.95, HUB, WHEEL);
    well.index.array.reverse();
    parts.push(part(well.toNonIndexed(), SEAM, LAMP.matt), box(s * 0.69, 0.9, WHEEL, 0.02, 0.62, 1.2, SEAM, LAMP.matt));
  }
  parts.push(box(0, 2.03, REAR + 0.01, 2.26, 2.06, 0.02, tint), box(0, 0.92, 3.95, 1.9, 0.5, 0.5, SEAM, LAMP.matt));
  return parts;
}

const GRILLES = {
  // Broad bars that follow the nose
  bars: () => [1.06, 1.15, 1.24, 1.33, 1.42].flatMap((y) => tile(0, y, 1.5, 0.036, { out: 0.034, deep: 0.03, r: 0.012, tint: SILVER, lamp: LAMP.chrome })),
  // Upright slats
  slats: () => steps(-0.7, 0.7, 14).flatMap((a) => tile(a, 1.24, 0.034, 0.46, { out: 0.036, deep: 0.03, r: 0.012, tint: SILVER, lamp: LAMP.chrome })),
  // Wire mesh with a broad band over it
  mesh: () => [...steps(-0.74, 0.74, 26).flatMap((a) => tile(a, 1.24, 0.012, 0.5, { out: 0.018, tint: 0x6d7276, lamp: LAMP.chrome })), ...steps(1.02, 1.46, 9).flatMap((y) => tile(0, y, 1.56, 0.012, { out: 0.02, tint: 0x6d7276, lamp: LAMP.chrome })), ...tile(0, 1.24, 1.56, 0.075, { out: 0.045, deep: 0.03, r: 0.02, tint: SILVER, lamp: LAMP.chrome })]
};

function lamps() {
  const parts = [];
  for (const s of [-1, 1]) {
    const turn = s > 0 ? LAMP.left : LAMP.right;
    // A dark housing round the corner: two lenses in bright bowls, a strip of light under them, the indicator outside
    parts.push(...tile(s * 1.03, 0.92, 0.6, 0.25, { out: 0.02, deep: 0.03, r: 0.05, tint: PLASTIC }), ...tile(s * 1.03, 0.92, 0.56, 0.21, { out: 0.022, r: 0.04, tint: 0x08090a, lamp: LAMP.gloss }));
    for (const [a, r] of [[0.85, 0.078], [1.03, 0.066]]) {
      parts.push(round(s * a, 0.94, [[r * 0.72, 0.026], [r, 0.052], [r + 0.012, 0.05], [r + 0.014, 0.02]], SILVER, LAMP.chrome), round(s * a, 0.94, [[0, 0.056], [r * 0.4, 0.052], [r * 0.74, 0.032]], LENS, LAMP.head));
    }
    parts.push(...tile(s * 0.95, 0.838, 0.34, 0.02, { out: 0.03, tint: LENS, lamp: LAMP.strip }), ...tile(s * 1.22, 0.92, 0.12, 0.17, { out: 0.032, deep: 0.012, r: 0.025, tint: AMBER, lamp: turn }));
  }
  return parts;
}

function bumper(tint, bar3) {
  const parts = [], middle = bar3 ? { tint: SILVER, lamp: LAMP.chrome } : { tint };
  // Three pieces with a gap between, a lip below, an air slot
  parts.push(...tile(0, 0.57, 1.32, 0.34, { out: 0.13, deep: 0.16, r: 0.04, ...middle }));
  parts.push(...tile(0, 0.36, 2.5, 0.1, { out: 0.09, deep: 0.12, r: 0.03, tint: PLASTIC, lamp: LAMP.matt }), ...tile(0, 0.46, 0.94, 0.075, { out: 0.134, r: 0.03, tint: SEAM, lamp: LAMP.matt }));
  for (let i = -4; i <= 4; i++) parts.push(...tile(i * 0.1, 0.46, 0.016, 0.07, { out: 0.137, tint: PLASTIC, lamp: LAMP.matt }));
  for (const s of [-1, 1]) {
    parts.push(...tile(s * 1.12, 0.57, 0.86, 0.34, { out: 0.12, deep: 0.15, r: 0.04, tint: PLASTIC, lamp: LAMP.matt }));
    // Fog lamp in its hollow, reflector, towing eye, bolts
    parts.push(...tile(s * 0.94, 0.56, 0.27, 0.17, { out: 0.124, r: 0.05, tint: SEAM, lamp: LAMP.gloss }), round(s * 0.94, 0.56, [[0.048, 0.126], [0.062, 0.145], [0.07, 0.12]], SILVER, LAMP.chrome), round(s * 0.94, 0.56, [[0, 0.148], [0.03, 0.144], [0.05, 0.128]], 0xe9ecec, LAMP.gloss));
    parts.push(...tile(s * 1.27, 0.56, 0.11, 0.05, { out: 0.13, r: 0.015, tint: AMBER, lamp: LAMP.gloss }), round(s * 0.57, 0.64, [[0, 0.142], [0.016, 0.14], [0.018, 0.13]], 0x6d7276, LAMP.chrome), round(s * 0.57, 0.5, [[0, 0.142], [0.016, 0.14], [0.018, 0.13]], 0x6d7276, LAMP.chrome));
    const at = lifted(s * 0.34, 0.33, 0.12);
    parts.push(part(new THREE.TorusGeometry(0.045, 0.014, 8, 16).rotateY(Math.PI / 2).translate(at.x, at.y, at.z), 0xd8431f));
  }
  return parts;
}

function windscreen() {
  const parts = [...tile(0, 2.25, 2.42, 1.2, { out: 0.005, r: 0.16, tint: SEAM, lamp: LAMP.gloss }), ...tile(0, 2.25, 2.3, 1.08, { out: 0.01, r: 0.13, tint: GLASS, lamp: LAMP.glass })];
  // Wipers: arm, blade and its spring, parked at a slant
  for (const [foot, tip] of [[-0.86, -0.2], [-0.05, 0.62]]) {
    const at = (a, y, out) => lifted(a, y, out).toArray(), y0 = 1.68, y1 = 1.98;
    parts.push(round(foot, y0, [[0, 0.05], [0.025, 0.045], [0.03, 0]], DARK, LAMP.matt), rod(at(foot, y0, 0.045), at(mix(foot, tip, 0.62), mix(y0, y1, 0.55), 0.05), 0.009, DARK, LAMP.matt));
    parts.push(rod(at(foot + 0.12, y0 + 0.06, 0.026), at(tip + 0.12, y1 + 0.02, 0.026), 0.0075, DARK, LAMP.matt), rod(at(foot + 0.3, y0 + 0.13, 0.036), at(tip - 0.06, y1 - 0.04, 0.036), 0.006, 0x3a3d41, LAMP.matt));
  }
  return parts;
}

// Door, window, handle, rail, steps, mirrors
function sides() {
  const parts = [];
  const line = (z0, y0, z1, y1, s) => tile(s * along((z0 + z1) / 2, (y0 + y1) / 2), (y0 + y1) / 2, Math.max(0.014, Math.abs(z1 - z0)), Math.max(0.014, Math.abs(y1 - y0)), { out: 0.003, tint: SEAM, lamp: LAMP.matt });
  for (const s of [-1, 1]) {
    const turn = s > 0 ? LAMP.left : LAMP.right, X = s * HALF;
    parts.push(...line(3.95, 1.24, 3.95, 2.92, s), ...line(2.5, 1.24, 2.5, 2.92, s), ...line(2.5, 2.92, 3.95, 2.92, s), ...line(2.5, 1.24, 3.95, 1.24, s));
    parts.push(...tile(s * along(3.27, 2.24), 2.24, 1.2, 1.06, { out: 0.006, r: 0.1, tint: SEAM, lamp: LAMP.gloss }), ...tile(s * along(3.4, 2.24), 2.24, 0.88, 0.96, { out: 0.01, r: 0.07, tint: GLASS, lamp: LAMP.glass }), ...tile(s * along(2.79, 2.24), 2.24, 0.2, 0.96, { out: 0.01, r: 0.05, tint: GLASS, lamp: LAMP.glass }));
    // A crease along the door, the handle in its hollow, hinges
    parts.push(...tile(s * along(3.2), 1.5, 1.36, 0.02, { out: 0.012, deep: 0.012, r: 0.01, tint: SILVER, lamp: LAMP.chrome }), ...tile(s * along(2.68), 1.62, 0.24, 0.09, { out: 0.005, r: 0.03, tint: SEAM, lamp: LAMP.matt }), ...tile(s * along(2.68), 1.635, 0.2, 0.034, { out: 0.03, deep: 0.02, r: 0.015, tint: SILVER, lamp: LAMP.chrome }));
    for (const y of [1.4, 2.75]) parts.push(...tile(s * along(3.99, y), y, 0.07, 0.1, { out: 0.02, deep: 0.02, r: 0.015, tint: PLASTIC, lamp: LAMP.matt }));
    parts.push(tube([[X * 0.995, 1.45, 2.41], [X * 1.045, 1.52, 2.41], [X * 1.02, 2.5, 2.41], [X * 0.95, 2.6, 2.41]], 0.016, SILVER, LAMP.chrome), ...tile(s * along(4.05), 1.34, 0.13, 0.06, { out: 0.014, deep: 0.012, r: 0.02, tint: AMBER, lamp: turn }));
    // Steps in a well before the wheel
    parts.push(...tile(s * along(3.8, 0.72), 0.74, 0.44, 0.36, { out: 0.004, r: 0.03, tint: SEAM, lamp: LAMP.matt }));
    for (const y of [0.6, 0.8]) parts.push(box(X * 1.01, y, 3.8, 0.07, 0.025, 0.42, SILVER, LAMP.chrome), box(X * 1.035, y - 0.02, 3.8, 0.012, 0.05, 0.42, PLASTIC, LAMP.matt));
    // Mirrors: a tall one and a round one below, on a bent arm
    parts.push(tube([[X * 0.97, 2.74, 4.0], [X * 1.13, 2.76, 4.18], [X * 1.24, 2.7, 4.24], [X * 1.24, 1.9, 4.24], [X * 1.12, 1.82, 4.16], [X * 0.99, 1.8, 3.98]], 0.018, DARK, LAMP.matt));
    parts.push(part(pill(0.2, 0.56, 0.1).translate(X * 1.24, 2.38, 4.25), DARK, LAMP.gloss), box(X * 1.24, 2.38, 4.196, 0.165, 0.5, 0.006, 0xdfe6ea, LAMP.chrome), part(pill(0.19, 0.18, 0.09).translate(X * 1.24, 1.97, 4.25), DARK, LAMP.gloss), box(X * 1.24, 1.97, 4.2, 0.15, 0.14, 0.006, 0xdfe6ea, LAMP.chrome));
  }
  // One that looks down over the nose, on the kerb side
  parts.push(tube([[-0.8, 2.86, 4.04], [-0.84, 2.92, 4.36], [-0.84, 2.8, 4.46]], 0.014, DARK, LAMP.matt), part(pill(0.24, 0.15, 0.07).rotateX(0.5).translate(-0.84, 2.74, 4.47), DARK, LAMP.gloss));
  return parts;
}
function roof({ horns, beacon, visor, tint }) {
  const parts = [];
  for (let i = -2; i <= 2; i++) parts.push(part(pill(0.15, 0.06, 0.08).translate(i * 0.4, 3.12, 3.86 - Math.abs(i) * 0.012), DARK, LAMP.matt), part(pill(0.11, 0.035, 0.04).translate(i * 0.4, 3.122, 3.905 - Math.abs(i) * 0.012), AMBER, LAMP.marker));
  if (visor) parts.push(...tile(0, 2.875, 2.3, 0.13, { out: 0.17, deep: 0.02, r: 0.05, tint: visor === 'paint' ? tint : 0x0b0c0e, lamp: LAMP.gloss }), ...[-0.95, -0.35, 0.35, 0.95].map((a) => rod(lifted(a, 2.9, 0).toArray(), lifted(a, 2.88, 0.16).toArray(), 0.012, DARK, LAMP.matt)));
  if (horns) for (const x of [-0.62, -0.46]) parts.push(part(new THREE.CylinderGeometry(0.022, 0.03, 0.5, 12).rotateX(Math.PI / 2).translate(x, 3.2, 3.2), SILVER, LAMP.chrome), part(new THREE.LatheGeometry([[0.03, 0], [0.04, 0.08], [0.085, 0.14], [0.07, 0.138], [0.0, 0.06]].map(([r, h]) => new THREE.Vector2(r, h)), 16).rotateX(Math.PI / 2).translate(x, 3.2, 3.45), SILVER, LAMP.chrome), box(x, 3.15, 3.1, 0.03, 0.08, 0.04, DARK));
  if (beacon) for (const x of [-0.8, 0.8]) parts.push(part(new THREE.CylinderGeometry(0.075, 0.085, 0.05, 16).translate(x, 3.12, 2.75), DARK), part(new THREE.SphereGeometry(0.07, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 1.6, 1).translate(x, 3.14, 2.75), AMBER, LAMP.marker));
  parts.push(rod([0.95, 3.05, 3.55], [1.0, 3.75, 3.4], 0.006, DARK));
  return parts;
}

// Upright exhaust behind the cab, in a shield with slots
function stack(x = -1.02) {
  const parts = [part(new THREE.CylinderGeometry(0.062, 0.062, 1.5, 16).translate(x, 2.55, 2.17), SILVER, LAMP.chrome), part(new THREE.CylinderGeometry(0.095, 0.095, 0.95, 18).translate(x, 1.9, 2.17), 0x8f9498, LAMP.chrome), part(new THREE.CylinderGeometry(0.064, 0.062, 0.26, 16, 1, true).rotateX(-0.6).translate(x, 3.38, 2.1), SILVER, LAMP.chrome), part(new THREE.CircleGeometry(0.06, 14).rotateX(-Math.PI / 2 - 0.6).translate(x, 3.47, 2.04), SEAM)];
  for (let i = 0; i < 7; i++) parts.push(part(new THREE.TorusGeometry(0.096, 0.006, 6, 20).rotateX(Math.PI / 2).translate(x, 1.52 + i * 0.125, 2.17), 0x55595d));
  return parts;
}

// grille: see GRILLES. plate, badge: places on the sheet
function truckCab(tint, { grille = 'bars', trim = PLASTIC, chrome = false, plate, badge, visor = null, horns = false, beacon = false, pipe = false }) {
  return [
    ...skin(tint), ...windscreen(), ...sides(), ...lamps(), ...bumper(trim, chrome), ...roof({ horns, beacon, visor, tint }), ...(pipe ? stack() : []),
    // The mask: a frame round the grille, a flap over it with the maker's name
    ...tile(0, 1.24, 1.7, 0.62, { out: 0.03, deep: 0.03, r: 0.07, tint: chrome ? SILVER : trim, lamp: chrome ? LAMP.chrome : LAMP.none }), ...tile(0, 1.24, 1.58, 0.52, { out: 0.032, r: 0.045, tint: 0x050506, lamp: LAMP.matt }), ...GRILLES[grille]().flat(),
    ...tile(0, 1.6, 2.0, 0.012, { out: 0.003, tint: SEAM, lamp: LAMP.matt }), ...tile(0, 0.79, 1.3, 0.012, { out: 0.003, tint: SEAM, lamp: LAMP.matt }),
    ...tile(0, 1.24, 0.5, 0.15, { out: 0.06, deep: 0.03, r: 0.03, tint: 0x0b0c0e, lamp: LAMP.gloss }), ...tile(0, 1.24, 0.46, 0.115, { out: 0.063, tint: 0x0b0c0e, sheet: badge }),
    ...tile(0, 0.655, 0.34, 0.155, { out: 0.136, tint: 0x0b0c0e }), ...tile(0, 0.655, 0.32, 0.14, { out: 0.142, tint: 0xffffff, sheet: plate })
  ];
}

export { truckCab, tile };
