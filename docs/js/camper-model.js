import * as THREE from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { vanBody } from './van-body.js';
import { HIGH as TALL, LOOKS, SHEET, WIDE, camperArt } from './camper-art.js';
import { mesh, mix, pill, rod, steps, tube } from './skin-plates.js';
import { LAMP, PAINT, box, createFleetMaterial, lettering, part } from './fleet-shapes.js';
import { tracedCab } from './truck-cabin.js';
import { saved } from './saved.js';

// The hippie van "Daydreamer", nose to +z: a tired camper of the forties with a snub nose, loose fenders, a split
// windscreen and stickers everywhere
const CAMPER = { wheelX: 0.78, wheelZ: 1.3, wheelRadius: 0.35, zFront: 2.42, zRear: -2.36, halfWidth: [[0, 0.98]], archFlare: 0, headlight: [0.68, 0.98] };
const PIPE = { across: 0.5, up: 0.33, along: -2.42 }; // where its exhaust ends
const PAINTS = [0x3f8f86, 0xc4603a, 0x76589f]; // one for each of its paintings
const LOW = 0.38, WAIST = 1.1, HIGH = 2.06, ARCH = 0.42;
const CREAM = 0xf1e6c8, SILVER = 0xb9bcbd, DARK = 0x17181b, SEAM = 0x33302c, GLASS = 0x0d1317, AMBER = 0xff9a1a, LENS = 0xf4f4ee, CANVAS = 0x8a6a45;
const chrome = LAMP.chrome, matt = LAMP.matt, gloss = LAMP.gloss;
const WINDOWS = [[0.3, 1.45, 0.62, 0.42], [-0.44, 1.45, 0.62, 0.42]], DOOR = [1.02, 1.45, 0.62, 0.44], PORTHOLE = [-1.24, 1.45, 0.21]; // z, y, size

const shell = () => vanBody({
  nose: [[LOW, 2.08], [0.6, 2.2], [0.86, 2.24], [1.0, 2.2], [WAIST, 2.1], [1.19, 1.95], [1.27, 1.87], [1.7, 1.7], [1.85, 1.56], [HIGH, 1.18]],
  tail: [[LOW, -2.06], [0.6, -2.18], [WAIST, -2.2], [1.45, -2.1], [1.75, -1.88], [HIGH, -1.4]],
  half: [[LOW, 0.82], [0.62, 0.85], [WAIST, 0.85], [1.62, 0.8], [1.84, 0.69], [1.98, 0.5], [HIGH, 0.36]],
  round: 0.64, power: 2.3, arch: { z: [CAMPER.wheelZ, -CAMPER.wheelZ], r: 0.41, y: 0.35 }, waist: WAIST, above: CREAM, below: PAINT, crown: 0.06,
  prints: { left: SHEET.left, right: SHEET.right, front: SHEET.front, rear: SHEET.rear }
});

// Loose fenders: from the crown on the body, over a round shoulder, down to the lip round the wheel; their tail runs out
function fenders() {
  const across = [[0.68, 1], [0.8, 1], [0.88, 0.96], [0.935, 0.84], [0.965, 0.62], [0.975, 0.35], [0.97, 0.1], [0.955, 0]];
  return [-1, 1].flatMap((s) => [CAMPER.wheelZ, -CAMPER.wheelZ].flatMap((z) => {
    const rows = steps(-0.2, Math.PI + 0.2, 26).map((a) => {
      const along = Math.cos(a), up = Math.sin(a), run = along < 0 ? 1 + 0.42 * along * along : 1.02;
      return across.map(([x, t]) => new THREE.Vector3(s * x, 0.35 + mix(ARCH, 0.59, t) * up, z + mix(ARCH * along, 0.59 * along * run, t)));
    });
    const shape = mesh(s < 0 ? rows.map((row) => [...row].reverse()) : rows);
    const lip = tube(steps(-0.2, Math.PI + 0.2, 16).map((a) => [s * 0.955, 0.35 + ARCH * Math.sin(a), z + ARCH * Math.cos(a)]), 0.012, SILVER, chrome);
    return [part(shape, PAINT), lip];
  }));
}

function daisy({ round }, x, y, r, tint, heart) {
  return [round(x, y, [[0, 0.034], [r * 0.16, 0.03], [r * 0.24, 0.012]], heart, gloss), ...steps(0, 7, 7).slice(1).map((k) => { const a = k / 7 * Math.PI * 2; return round(x + Math.cos(a) * r * 0.56, y + Math.sin(a) * r * 0.56, [[0, 0.02], [r * 0.2, 0.017], [r * 0.29, 0.002]], tint, gloss); })];
}

function numberPlate({ tile }, y, out) {
  return [...tile(0, y, 0.32, 0.15, { out, deep: 0.01, tint: 0xf3c21c }), ...tile(0, y + 0.055, 0.32, 0.03, { out: out + 0.003, tint: 0x1d2c56 }),
    ...[-0.1, -0.06, -0.02, 0.03, 0.07, 0.11].flatMap((x, i) => tile(x, y - 0.01, i % 3 ? 0.028 : 0.017, 0.065, { out: out + 0.003, tint: 0x1d2c56 }))];
}

// A single blade with two horns
function bumper(z, way) {
  const at = (x) => [x, 0.46, z - way * 0.2 * (x / 0.95) ** 2], parts = [tube(steps(-0.95, 0.95, 12).map(at), 0.038, SILVER, chrome)];
  for (const s of [-1, 1]) parts.push(part(new THREE.CapsuleGeometry(0.036, 0.16, 4, 10).translate(s * 0.36, 0.5, z - way * 0.02), SILVER, chrome), rod([s * 0.36, 0.44, z - way * 0.35], [s * 0.36, 0.45, z - way * 0.03], 0.022, DARK, matt));
  return parts;
}

function face({ front }) {
  const { tile, round, lifted } = front, parts = [], at = (x, y, out) => lifted(x, y, out).toArray();
  // Two panes with a post between them, a visor over both
  for (const s of [-1, 1]) {
    parts.push(...tile(s * 0.325, 1.48, 0.6, 0.42, { out: 0.008, r: 0.12, tint: SILVER, lamp: chrome }), ...tile(s * 0.325, 1.48, 0.545, 0.365, { out: 0.012, r: 0.1, tint: GLASS, lamp: LAMP.glass }));
    parts.push(rod(at(s * 0.12, 1.7, 0.03), at(s * 0.34, 1.4, 0.022), 0.006, DARK, matt), rod(at(s * 0.24, 1.36, 0.02), at(s * 0.44, 1.46, 0.02), 0.006, DARK, matt));
  }
  const visor = steps(-0.66, 0.66, 12).map((x) => [lifted(x, 1.74, 0.0), lifted(x, 1.72, 0.17)]);
  for (const flip of [false, true]) parts.push(part(mesh([0, 1].map((k) => (flip ? [...visor].reverse() : visor).map((v) => v[k]))), PAINT));
  parts.push(tube(visor.map((v) => v[1].toArray()), 0.012, SILVER, chrome));
  // A tall grille with bars, under a daisy
  parts.push(...tile(0, 0.76, 0.52, 0.46, { out: 0.012, r: 0.2, tint: SILVER, lamp: chrome }), ...tile(0, 0.76, 0.46, 0.4, { out: 0.016, r: 0.17, tint: 0x08090a, lamp: matt }));
  for (const x of steps(-0.18, 0.18, 6)) { const h = 0.18 * Math.sqrt(1 - (x / 0.26) ** 2); parts.push(tube([-1, -0.4, 0.4, 1].map((k) => at(x, 0.76 + h * k, 0.028)), 0.011, SILVER, chrome)); }
  parts.push(...daisy(front, 0, 1.06, 0.12, 0xffffff, 0xffb81c), tube([1.0, 1.05, 1.1, 1.17].map((y) => at(0.0, y, 0.004)), 0.008, SILVER, chrome));
  for (const s of [-1, 1]) {
    // Lamps in pods on the fenders
    const spin = (points, tint, lamp) => part(new THREE.LatheGeometry(points.map(([r, z]) => new THREE.Vector2(r, z)).reverse(), 24).rotateX(Math.PI / 2).translate(s * 0.68, 0.98, 2.0), tint, lamp);
    parts.push(spin([[0.128, 0.16], [0.136, 0.08], [0.128, -0.02], [0.1, -0.15], [0.05, -0.26], [0.001, -0.3]], PAINT), spin([[0.106, 0.178], [0.128, 0.186], [0.14, 0.165], [0.134, 0.14]], SILVER, chrome), spin([[0.001, 0.215], [0.05, 0.21], [0.112, 0.176]], LENS, LAMP.head));
    parts.push(part(new THREE.CapsuleGeometry(0.036, 0.09, 4, 10).rotateX(Math.PI / 2).translate(s * 0.86, 0.95, 1.52), SILVER, chrome), part(new THREE.SphereGeometry(0.034, 10, 8).translate(s * 0.86, 0.95, 1.585), AMBER, s > 0 ? LAMP.left : LAMP.right));
  }
  return [...parts, ...bumper(2.34, 1), ...numberPlate(front, 0.45, 0.05)];
}

function back({ rear }) {
  const { tile, round } = rear, parts = [];
  // Two small windows in the hatch, the engine's lid with slots
  for (const s of [-1, 1]) {
    parts.push(...tile(s * 0.27, 1.46, 0.46, 0.34, { out: 0.008, r: 0.14, tint: SILVER, lamp: chrome }), ...tile(s * 0.27, 1.46, 0.4, 0.28, { out: 0.012, r: 0.115, tint: GLASS, lamp: gloss }));
    for (const [k, x] of steps(0.33, 0.43, 2).entries()) parts.push(...tile(s * x, 1.46, 0.05, 0.24, { out: k % 2 ? 0.02 : 0.026, deep: 0.01, r: 0.02, tint: k % 2 ? 0xe98a2e : 0xf6a94a, lamp: gloss }));
    const turn = s > 0 ? LAMP.right : LAMP.left;
    [[0.96, 0xc01212, LAMP.brake, 0.054], [0.83, AMBER, turn, 0.04]].forEach(([y, tint, lamp, r]) => parts.push(round(s * 0.62, y, [[0, 0.07], [r * 0.7, 0.06], [r, 0.03]], tint, lamp), round(s * 0.62, y, [[r, 0.036], [r + 0.011, 0.034], [r + 0.02, 0]], SILVER, chrome)));
  }
  parts.push(...tile(0, 1.2, 1.1, 0.012, { out: 0.003, tint: SEAM, lamp: matt }), ...tile(0, 1.24, 0.15, 0.03, { out: 0.03, deep: 0.025, r: 0.012, tint: SILVER, lamp: chrome }));
  parts.push(...tile(0, 1.02, 0.86, 0.01, { out: 0.003, tint: SEAM, lamp: matt }), ...[-0.43, 0.43].flatMap((x) => tile(x, 0.8, 0.01, 0.44, { out: 0.003, tint: SEAM, lamp: matt })));
  for (const y of [0.89, 0.925, 0.96]) for (const x of [-0.2, 0.2]) parts.push(...tile(x, y, 0.28, 0.014, { out: 0.006, r: 0.006, tint: 0x0b0b0c, lamp: matt }));
  const { across: x, up: y, along: z } = PIPE;
  parts.push(tube([[x - 0.2, 0.4, -1.8], [x - 0.02, 0.36, -2.05], [x, y, -2.2], [x, y, z]], 0.032, 0x8a7a6a, chrome), rod([x, y, z + 0.02], [x, y, z - 0.002], 0.024, 0x050505, matt));
  return [...parts, ...bumper(-2.32, -1), ...numberPlate(rear, 0.7, 0.012)];
}

function sides(body) {
  const parts = [], [doorZ, doorY, doorW, doorH] = DOOR, [holeZ, holeY, holeR] = PORTHOLE;
  for (const s of [-1, 1]) {
    const { tile, round } = s > 0 ? body.left : body.right, u = (z) => -s * z;
    parts.push(...tile(u(doorZ), doorY, doorW, doorH, { out: 0.008, r: 0.13, tint: SILVER, lamp: chrome }), ...tile(u(doorZ), doorY, doorW - 0.06, doorH - 0.06, { out: 0.012, r: 0.105, tint: GLASS, lamp: LAMP.glass }));
    // Windows with curtains: folds of cloth, a rail above, tied back at the sides
    WINDOWS.forEach(([z, y, w, h]) => {
      parts.push(...tile(u(z), y, w, h, { out: 0.008, r: 0.12, tint: SILVER, lamp: chrome }), ...tile(u(z), y, w - 0.06, h - 0.06, { out: 0.012, r: 0.095, tint: GLASS, lamp: gloss }));
      for (const e of [-1, 1]) for (let k = 0; k < 4; k++) parts.push(...tile(u(z) + e * (w / 2 - 0.055 - k * 0.042), y, 0.038, 0.335 - (k ? 0 : 0.05), { out: k % 2 ? 0.02 : 0.027, deep: 0.01, r: 0.016, lean: -e * 0.03 * k / 3, tint: k % 2 ? 0xe98a2e : 0xf6a94a, lamp: gloss }), ...(k === 1 ? tile(u(z) + e * (w / 2 - 0.1), y - 0.05, 0.13, 0.022, { out: 0.032, r: 0.01, tint: 0xfff3da, lamp: gloss }) : []));
      parts.push(...tile(u(z), y + 0.15, w - 0.1, 0.018, { out: 0.032, r: 0.008, tint: 0xb98a55, lamp: gloss }));
    });
    // A porthole
    parts.push(round(u(holeZ), holeY, [[holeR - 0.045, 0.012], [holeR - 0.03, 0.03], [holeR - 0.01, 0.026], [holeR, 0]], SILVER, chrome), round(u(holeZ), holeY, [[0, 0.018], [holeR - 0.04, 0.012]], GLASS, gloss));
    // Doors hung at the back, with hinges and handles; a trim; a step of ribbed rubber between the fenders
    for (const [z, y, h] of [[0.65, 1.06, 1.2], [1.38, 1.24, 0.6]]) parts.push(...tile(u(z), y, 0.01, h, { out: 0.003, tint: SEAM, lamp: matt }));
    if (s < 0) for (const z of [-0.07, -0.8]) parts.push(...tile(u(z), 1.04, 0.01, 1.2, { out: 0.003, tint: SEAM, lamp: matt }));
    for (const y of [0.98, 1.24]) parts.push(...tile(u(0.65), y, 0.07, 0.045, { out: 0.026, deep: 0.024, r: 0.012, tint: SILVER, lamp: chrome }));
    parts.push(...tile(u(1.22), 1.16, 0.13, 0.026, { out: 0.036, deep: 0.03, r: 0.012, tint: SILVER, lamp: chrome }), ...(s < 0 ? tile(u(-0.7), 1.16, 0.13, 0.026, { out: 0.036, deep: 0.03, r: 0.012, tint: SILVER, lamp: chrome }) : []));
    parts.push(...tile(u(-0.05), WAIST, 3.3, 0.022, { out: 0.012, deep: 0.011, r: 0.009, tint: SILVER, lamp: chrome }));
    parts.push(box(s * 0.87, 0.36, -0.12, 0.2, 0.045, 1.72, 0x26211d, matt), box(s * 0.968, 0.362, -0.12, 0.012, 0.05, 1.72, SILVER, chrome));
    parts.push(tube([[s * 0.8, 1.3, 1.44], [s * 0.96, 1.38, 1.54], [s * 1.03, 1.46, 1.56]], 0.01, SILVER, chrome), part(new THREE.SphereGeometry(0.085, 16, 9, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(Math.PI / 2).scale(1, 1, 0.6).translate(s * 1.03, 1.53, 1.54), SILVER, chrome), part(new THREE.CircleGeometry(0.076, 18).rotateY(Math.PI).translate(s * 1.03, 1.53, 1.535), 0xdfe6ea, chrome));
  }
  return parts;
}

// A roof of patched canvas, half rolled back; an antenna with a ball
function roof(body) {
  const parts = [], rail = steps(1.1, -1.3, 14).map((z) => body.left.lifted(-z, 1.76, 0.01));
  for (const s of [-1, 1]) parts.push(tube(rail.map((p) => [s * p.x, p.y, p.z]), 0.014, SILVER, chrome));
  parts.push(part(pill(0.7, 1.5, 0.05).rotateX(-Math.PI / 2).translate(0, 2.12, -0.12), CANVAS, matt));
  for (const z of steps(-0.72, 0.42, 5)) parts.push(part(new THREE.CapsuleGeometry(0.014, 0.64, 4, 8).rotateZ(Math.PI / 2).translate(0, 2.145, z), 0x75583a, matt));
  parts.push(part(pill(0.2, 0.2, 0.01).rotateX(-Math.PI / 2).rotateY(0.3).translate(0.12, 2.15, 0.1), 0xe98a2e, matt), part(pill(0.16, 0.2, 0.01).rotateX(-Math.PI / 2).rotateY(-0.2).translate(-0.16, 2.15, -0.42), 0x3f8f86, matt));
  parts.push(part(new THREE.CapsuleGeometry(0.06, 0.6, 4, 12).rotateZ(Math.PI / 2).translate(0, 2.17, 0.58), CANVAS, matt));
  parts.push(rod([0.6, 1.8, 1.25], [0.66, 2.5, 1.02], 0.005, SILVER, chrome), part(new THREE.SphereGeometry(0.035, 10, 8).translate(0.66, 2.51, 1.02), 0xff7eb6, gloss));
  return parts;
}

// Where the skin is free for stickers, in parts of a face's width and height (y down)
const Z0 = -2.2, Z1 = 2.1, up = (y) => HIGH - y * (HIGH - LOW);
const outside = (a, b, ra, rb, w, h) => Math.abs(a) > w / 2 + ra * 0.8 || Math.abs(b) > h / 2 + rb * 0.8;
const side = (s) => (x, y, rx, ry) => {
  const z = s > 0 ? mix(Z1, Z0, x) : mix(Z0, Z1, x), h = up(y), r = rx * (Z1 - Z0), t = ry * (HIGH - LOW);
  if (h + t > 1.86 || h - t < 0.4 || z + r * 1.2 > 1.76 || z - r * 1.2 < -1.8 || Math.abs(h - WAIST) < 0.03) return false;
  if ([CAMPER.wheelZ, -CAMPER.wheelZ].some((c) => Math.hypot(z - c + 0.08, h - 0.35) < 0.68 + r * 0.7)) return false;
  return [...WINDOWS, DOOR].every(([c, v, w, k]) => outside(z - c, h - v, r, t, w, k)) && Math.hypot(z - PORTHOLE[0], h - PORTHOLE[1]) > PORTHOLE[2] + r * 0.9;
};
const end = (blocked, top) => (x, y, rx, ry) => {
  const a = (x - 0.5) * 1.7, h = up(y), r = rx * 1.7, t = ry * (HIGH - LOW);
  return h + t < top && h - t > 0.56 && Math.abs(a) + r < 0.72 && blocked.every(([c, v, w, k]) => outside(Math.abs(a) - c, h - v, r, t, w, k));
};
const FREE = { left: side(1), right: side(-1), front: end([[0, 0.76, 0.52, 0.46], [0, 1.06, 0.26, 0.26], [0.68, 0.98, 0.3, 0.3]], 1.24), rear: end([[0.27, 1.46, 0.46, 0.34], [0.62, 0.9, 0.16, 0.3], [0, 0.7, 0.32, 0.17], [0, 0.925, 0.7, 0.1]], 1.78) };

const DRIVER = { WALL: 0.77, FLOOR: 0.6, CEILING: 1.86, BACK: 0.4, FRONT: 1.96, DASH: 1.14, SEAT: 0.72, BELT: 1.14, X: 0.36, glass: [1.26, 1.66, 0.7, 1.34, 1.6], mate: 1, dress: { hair: 0x6b4423 } };

const camperGeometry = () => saved('camper', () => { const body = shell(); return mergeGeometries([...body.parts, ...fenders(), ...face(body), ...back(body), ...sides(body), ...roof(body)]); });
const createCamperMaterial = () => createFleetMaterial(lettering(4096, Math.round(TALL * LOOKS * 4096 / WIDE), camperArt((HIGH - WAIST) / (HIGH - LOW), FREE)), 0.6, tracedCab(DRIVER), { painted: true, looks: LOOKS });

export { CAMPER, PAINTS, PIPE, LOOKS, camperGeometry, createCamperMaterial };
