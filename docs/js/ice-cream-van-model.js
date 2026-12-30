import * as THREE from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { vanBody } from './van-body.js';
import { SHEET, SIZE, iceCreamArt } from './ice-cream-art.js';
import { swirlCone } from './ice-cream-cone.js';
import { mix, pill, rod, steps, tube } from './skin-plates.js';
import { LAMP, PAINT, box, createFleetMaterial, label, lettering, part } from './fleet-shapes.js';
import { tracedCab } from './truck-cabin.js';
import { saved } from './saved.js';

// The ice cream van, nose to +z: a rounded nose, a tall body, its serving window on the kerb side (-x)
const ICE_CREAM_VAN = { wheelX: 0.86, wheelZ: 1.72, wheelRadius: 0.37, zFront: 2.86, zRear: -2.82, halfWidth: [[0, 1]], archFlare: 0, headlight: [0.7, 0.86] };
const WAIST = 1.2, LOW = 0.42, HIGH = 2.62, HATCH = { side: -1, z: [-1.35, 0.55], y: [1.28, 2.14] };
const CREAM = 0xfff1d6, WHITE = 0xfaf7f0, SILVER = 0xc9cdd0, STEEL = 0xaeb4b8, DARK = 0x17181b, SEAM = 0x3a2a30, GLASS = 0x0d1317, AMBER = 0xff9a1a, LENS = 0xf4f4ee, PLUM = 0x5b2145;
const CONE = { y: 2.77, z: 0.1, size: 1.45 };
const FLAVOURS = [0xff9dbd, 0xbff0dc, 0xfff0b8, 0x7a4526, 0x8fd3f0, 0xffb066];
const chrome = LAMP.chrome, matt = LAMP.matt, gloss = LAMP.gloss;

const ball = (x, y, z, r, tint, lamp, squash = 1) => part(new THREE.SphereGeometry(r, 14, 10).scale(1, squash, 1).translate(x, y, z), tint, lamp);
const can = (x, y, z, r, h, tint, lamp, top = r) => part(new THREE.CylinderGeometry(top, r, h, 18).translate(x, y, z), tint, lamp);

const shell = () => vanBody({
  nose: [[LOW, 2.7], [0.6, 2.8], [0.86, 2.83], [1.05, 2.76], [1.18, 2.6], [1.27, 2.42], [1.34, 2.33], [2.02, 1.93], [2.16, 1.8], [2.34, 1.72], [2.5, 1.66], [HIGH, 1.44]],
  tail: [[LOW, -2.74], [0.8, -2.8], [2.3, -2.74], [2.48, -2.68], [HIGH, -2.44]],
  half: [[LOW, 0.96], [0.8, 1], [WAIST, 0.995], [2.26, 0.95], [2.48, 0.89], [HIGH, 0.66]],
  round: 0.42, power: 2.9, arch: { z: [ICE_CREAM_VAN.wheelZ, -ICE_CREAM_VAN.wheelZ], r: 0.46, y: 0.38 }, waist: WAIST, above: CREAM, below: PAINT, hole: HATCH, crown: 0.06,
  prints: { left: SHEET.left, right: SHEET.right, front: SHEET.front, rear: SHEET.rear }
});

function face({ front }) {
  const { tile, round, lifted } = front, parts = [];
  // Windscreen with its frame, wipers, a visor above
  parts.push(...tile(0, 1.69, 1.68, 0.72, { out: 0.006, r: 0.16, tint: SILVER, lamp: chrome }), ...tile(0, 1.69, 1.62, 0.66, { out: 0.01, r: 0.13, tint: GLASS, lamp: LAMP.glass }));
  for (const [foot, tip] of [[-0.56, -0.08], [0.02, 0.5]]) {
    const at = (x, y, out) => lifted(x, y, out).toArray();
    parts.push(round(foot, 1.345, [[0, 0.04], [0.022, 0.036], [0.026, 0]], DARK, matt), rod(at(foot, 1.345, 0.035), at(mix(foot, tip, 0.6), 1.5, 0.045), 0.008, DARK, matt), rod(at(foot + 0.12, 1.39, 0.022), at(tip + 0.1, 1.6, 0.022), 0.007, DARK, matt));
  }
  parts.push(...tile(0, 2.12, 1.6, 0.05, { out: 0.13, deep: 0.13, r: 0.02, tint: PAINT }));
  // A smiling grille of chrome bars, the badge in its middle
  for (const [y, w] of [[0.99, 0.94], [0.92, 0.9], [0.85, 0.8], [0.78, 0.62]]) for (const s of [-1, 1]) parts.push(...tile(s * w / 4, y, w / 2 + 0.02, 0.026, { out: 0.03, deep: 0.03, r: 0.012, lean: 0, tint: SILVER, lamp: chrome }));
  parts.push(...tile(0, 0.885, 1.0, 0.32, { out: 0.008, r: 0.14, tint: 0x0b0b0c, lamp: matt }), round(0, 0.9, [[0.12, 0.045], [0.135, 0.05], [0.142, 0.02]], SILVER, chrome), ...tile(0, 0.9, 0.24, 0.24, { out: 0.047, r: 0.12, tint: WHITE, sheet: SHEET.badge }));
  for (const s of [-1, 1]) {
    const turn = s > 0 ? LAMP.left : LAMP.right;
    // Big round lamps in bright bowls with a lid over them, indicators below
    parts.push(round(s * 0.7, 0.88, [[0.1, 0.03], [0.135, 0.075], [0.152, 0.07], [0.158, 0.0]], SILVER, chrome), round(s * 0.7, 0.88, [[0, 0.085], [0.06, 0.078], [0.115, 0.045]], LENS, LAMP.head));
    parts.push(round(s * 0.7, 0.68, [[0, 0.05], [0.035, 0.044], [0.05, 0.02]], AMBER, turn), round(s * 0.7, 0.68, [[0.05, 0.03], [0.06, 0.028], [0.063, 0]], SILVER, chrome));
    // Overriders on the bumper
    parts.push(...tile(s * 0.42, 0.51, 0.07, 0.2, { out: 0.15, deep: 0.06, r: 0.03, tint: SILVER, lamp: chrome }));
  }
  parts.push(...tile(0, 0.5, 1.84, 0.12, { out: 0.11, deep: 0.09, r: 0.045, tint: SILVER, lamp: chrome }), ...tile(0, 0.43, 1.7, 0.05, { out: 0.06, deep: 0.05, r: 0.02, tint: DARK, lamp: matt }));
  parts.push(...tile(0, 0.52, 0.34, 0.16, { out: 0.125, tint: DARK }), ...tile(0, 0.52, 0.32, 0.145, { out: 0.13, tint: 0xffffff, sheet: SHEET.plate }));
  // The bonnet's edge and its handle
  parts.push(...tile(0, 1.09, 1.36, 0.012, { out: 0.003, tint: SEAM, lamp: matt }), ...tile(0, 1.13, 0.16, 0.022, { out: 0.03, deep: 0.03, r: 0.01, tint: SILVER, lamp: chrome }));
  return parts;
}

function back({ rear }) {
  const { tile, round } = rear, parts = [];
  // Two doors with their hinges and handle; lamps in a row down each side
  parts.push(...tile(0, 1.42, 0.012, 1.68, { out: 0.003, tint: SEAM, lamp: matt }));
  for (const s of [-1, 1]) {
    const turn = s > 0 ? LAMP.right : LAMP.left;
    parts.push(...tile(s * 0.68, 1.42, 0.012, 1.68, { out: 0.003, tint: SEAM, lamp: matt }), ...tile(s * 0.055, 1.24, 0.03, 0.26, { out: 0.035, deep: 0.03, r: 0.012, tint: SILVER, lamp: chrome }));
    for (const y of [0.74, 1.4, 2.06]) parts.push(...tile(s * 0.7, y, 0.1, 0.05, { out: 0.018, deep: 0.018, r: 0.015, tint: SILVER, lamp: chrome }));
    [[0.94, 0xc01212, LAMP.brake, 0.056], [0.8, AMBER, turn, 0.05], [0.68, LENS, gloss, 0.04]].forEach(([y, tint, lamp, r]) => parts.push(round(s * 0.79, y, [[0, 0.045], [r * 0.7, 0.038], [r, 0.015]], tint, lamp), round(s * 0.79, y, [[r, 0.026], [r + 0.012, 0.024], [r + 0.015, 0]], SILVER, chrome)));
    parts.push(...tile(s * 0.34, 1.87, 0.5, 0.36, { out: 0.006, r: 0.09, tint: SILVER, lamp: chrome }), ...tile(s * 0.34, 1.87, 0.46, 0.32, { out: 0.01, r: 0.075, tint: GLASS, lamp: gloss }));
  }
  parts.push(...tile(0, 0.5, 1.84, 0.12, { out: 0.12, deep: 0.1, r: 0.045, tint: SILVER, lamp: chrome }), ...tile(0, 0.68, 0.34, 0.16, { out: 0.012, deep: 0.012, tint: DARK }), ...tile(0, 0.68, 0.32, 0.145, { out: 0.016, tint: 0xffffff, sheet: SHEET.plate }), ...tile(0, 2.33, 0.4, 0.05, { out: 0.02, deep: 0.02, r: 0.02, tint: 0xc01212, lamp: LAMP.brake }));
  // Exhaust, low on the road side
  parts.push(rod([0.55, 0.36, -2.3], [0.55, 0.36, -2.9], 0.032, STEEL, chrome), rod([0.55, 0.36, -2.88], [0.55, 0.36, -2.903], 0.025, 0x050505, matt));
  return parts;
}

function sides(body) {
  const parts = [];
  for (const s of [-1, 1]) {
    const { tile, round } = s > 0 ? body.left : body.right, u = (z) => -s * z, turn = s > 0 ? LAMP.left : LAMP.right, X = (y) => s * body.wide(y);
    // Door with its window, quarter light, handle
    parts.push(...tile(u(1.38), 1.7, 0.86, 0.68, { out: 0.006, r: 0.12, tint: SILVER, lamp: chrome }), ...tile(u(1.28), 1.7, 0.56, 0.61, { out: 0.01, r: 0.085, tint: GLASS, lamp: LAMP.glass }), ...tile(u(1.69), 1.68, 0.19, 0.56, { out: 0.01, r: 0.07, tint: GLASS, lamp: LAMP.glass }));
    for (const z of [0.84, 1.88]) parts.push(...tile(u(z), z > 1 ? 1.52 : 1.36, 0.012, z > 1 ? 0.98 : 1.62, { out: 0.003, tint: SEAM, lamp: matt }));
    parts.push(...tile(u(1.03), 1.13, 0.17, 0.03, { out: 0.04, deep: 0.035, r: 0.012, tint: SILVER, lamp: chrome }), round(u(1.03), 1.08, [[0, 0.012], [0.014, 0.01], [0.018, 0]], SILVER, chrome));
    // Chrome trim where the colours meet, sill, side lamps
    parts.push(...tile(u(-0.25), WAIST, s < 0 ? 0.01 : 4.0, 0.024, { out: 0.016, deep: 0.014, r: 0.01, tint: SILVER, lamp: chrome }), ...tile(u(0), 0.47, 2.36, 0.07, { out: 0.03, deep: 0.03, r: 0.03, tint: SILVER, lamp: chrome }));
    parts.push(round(u(2.24), 1.02, [[0, 0.035], [0.025, 0.03], [0.036, 0.008]], AMBER, turn), ...[-2.3, -0.1].map((z) => round(u(z), 0.62, [[0, 0.02], [0.022, 0.016], [0.028, 0]], AMBER, LAMP.marker)));
    for (const z of [1.72, -1.72]) parts.push(part(new THREE.TorusGeometry(0.472, 0.026, 8, 30, Math.PI * 1.02).rotateZ(-0.03).rotateY(Math.PI / 2).translate(X(0.6) + s * 0.004, 0.38, z), SILVER, chrome));
    // Round mirrors on an arm
    parts.push(tube([[X(1.4) * 0.97, 1.34, 2.05], [s * 1.12, 1.48, 2.16], [s * 1.2, 1.66, 2.18]], 0.014, SILVER, chrome), part(new THREE.SphereGeometry(0.13, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(Math.PI / 2).scale(0.95, 1.1, 0.7).translate(s * 1.2, 1.76, 2.16), SILVER, chrome), part(new THREE.CircleGeometry(0.115, 20).rotateY(Math.PI).scale(1, 1.1, 1).translate(s * 1.2, 1.76, 2.155), 0xdfe6ea, chrome));
  }
  // A menu beside the window, a sign on the other side of it
  parts.push(...body.right.tile(-1.83, 1.72, 0.62, 0.77, { out: 0.03, deep: 0.03, r: 0.03, tint: SILVER, lamp: chrome }), ...body.right.tile(-1.83, 1.72, 0.57, 0.71, { out: 0.034, tint: WHITE, sheet: SHEET.menu }));
  parts.push(...body.left.tile(1.95, 1.62, 0.55, 0.4, { out: 0.02, deep: 0.02, r: 0.05, tint: SILVER, lamp: chrome }), ...body.left.tile(1.95, 1.62, 0.51, 0.36, { out: 0.024, tint: PLUM, sheet: SHEET.sign }));
  return parts;
}

// What is seen through the window: walls, the counter, machines, tubs of ice cream, jars, cups and cones
function kitchen() {
  const parts = [], [z0, z1] = HATCH.z, [y0, y1] = HATCH.y, middle = (z0 + z1) / 2, long = z1 - z0, IN = 0.02, wall = 0xf3f7f4;
  const deep = 0.9 + IN, x0 = -0.93 + deep / 2;
  parts.push(box(IN, 1.72, middle, 0.02, 1.12, long + 0.1, wall), box(x0, 2.29, middle, deep, 0.02, long + 0.1, WHITE), box(x0, y0 - 0.012, middle, deep, 0.024, long + 0.1, STEEL, chrome));
  for (const z of [z0 - 0.03, z1 + 0.03]) parts.push(box(x0, 1.76, z, deep, 1.08, 0.02, wall));
  // Tiles, a shelf, light under the ceiling
  for (const y of [1.5, 1.72, 1.94]) parts.push(box(IN - 0.012, y, middle, 0.004, 0.006, long, 0xb9c8c2));
  for (const z of steps(z0, z1, 9)) parts.push(box(IN - 0.012, 1.72, z, 0.004, 0.9, 0.006, 0xb9c8c2));
  parts.push(box(x0 - 0.12, 2.262, middle, 0.1, 0.03, long - 0.3, 0xffffff, LAMP.strip), box(IN - 0.12, 1.93, middle - 0.45, 0.2, 0.02, 0.86, STEEL, chrome));
  // Soft serve machine: steel box, three taps with levers over a drip tray
  const m = 0.13;
  parts.push(part(pill(0.62, 0.8, 0.42).rotateY(-Math.PI / 2).translate(-0.22, 1.68, m), STEEL, chrome), box(-0.45, 1.86, m, 0.014, 0.2, 0.54, 0xff5d92, gloss), box(-0.44, 1.38, m, 0.16, 0.02, 0.5, DARK), box(-0.44, 1.31, m, 0.2, 0.06, 0.56, STEEL, chrome));
  [-0.18, 0, 0.18].forEach((dz, i) => parts.push(can(-0.5, 1.68, m + dz, 0.035, 0.12, STEEL, chrome), can(-0.5, 1.6, m + dz, 0.02, 0.05, 0x24262a, matt, 0.03), rod([-0.5, 1.74, m + dz], [-0.6, 1.8, m + dz], 0.009, DARK, matt), ball(-0.61, 1.805, m + dz, 0.022, FLAVOURS[i], gloss)));
  // Freezer with tubs, their heaps and scoops
  parts.push(box(-0.5, 1.33, middle - 0.42, 0.6, 0.1, 0.94, WHITE, gloss), box(-0.5, 1.385, middle - 0.42, 0.62, 0.015, 0.96, STEEL, chrome));
  for (let i = 0; i < 6; i++) {
    const x = -0.66 + (i % 2) * 0.3, z = middle - 0.72 + Math.floor(i / 2) * 0.3;
    parts.push(can(x, 1.4, z, 0.125, 0.05, STEEL, chrome), ball(x, 1.405, z, 0.112, FLAVOURS[i], undefined, 0.62), ball(x + 0.03, 1.455, z - 0.03, 0.055, FLAVOURS[i], undefined, 0.8), ball(x - 0.045, 1.45, z + 0.03, 0.04, FLAVOURS[i]));
  }
  parts.push(rod([-0.62, 1.44, middle - 0.13], [-0.76, 1.56, middle - 0.02], 0.011, STEEL, chrome));
  // On the shelf: jars of toppings, cups, a pile of cones; on the wall the board
  [0xff5d92, 0x7a4526, 0xffc93c, 0x66c6ee, 0x7fdcb8].forEach((tint, i) => parts.push(can(IN - 0.12, 2.0, middle - 0.8 + i * 0.13, 0.045, 0.12, tint, gloss), can(IN - 0.12, 2.07, middle - 0.8 + i * 0.13, 0.047, 0.02, SILVER, chrome)));
  for (let i = 0; i < 6; i++) parts.push(can(IN - 0.12, 1.975 + i * 0.022, middle - 0.1, 0.03, 0.04, i % 2 ? 0xffffff : 0xff9dbd, undefined, 0.045));
  parts.push(...[0, 1].flatMap((k) => steps(0, 0.36, 6).map((up) => part(new THREE.CylinderGeometry(0.045, 0.012, 0.13, 12).translate(-0.8, 1.36 + up * 0.5, z1 - 0.09 - k * 0.11), 0xe0a558))));
  parts.push(label(0.6, 0.36, IN - 0.02, 1.67, middle - 0.42, -Math.PI / 2, SHEET.board, 0xffffff), box(IN - 0.012, 1.67, middle - 0.42, 0.01, 0.4, 0.64, 0xb98a55));
  // The till
  parts.push(box(-0.78, 1.36, middle + 0.3, 0.2, 0.12, 0.24, DARK, gloss), box(-0.74, 1.46, middle + 0.3, 0.02, 0.14, 0.2, 0x8fd3f0, LAMP.strip));
  // Frame of the window, the ledge outside with napkins and a bell
  const X = -0.985;
  for (const z of [z0, z1]) parts.push(box(X + 0.01, 1.71, z, 0.05, 0.9, 0.035, SILVER, chrome));
  parts.push(box(X + 0.02, y1, middle, 0.05, 0.035, long + 0.035, SILVER, chrome), part(pill(long + 0.1, 0.045, 0.32).rotateY(-Math.PI / 2).translate(X - 0.12, y0 - 0.02, middle), STEEL, chrome));
  for (const z of [z0 + 0.2, middle, z1 - 0.2]) parts.push(rod([X, 1.08, z], [X - 0.22, 1.235, z], 0.012, SILVER, chrome));
  parts.push(box(X - 0.12, 1.31, z1 - 0.16, 0.12, 0.11, 0.13, STEEL, chrome), box(X - 0.12, 1.37, z1 - 0.16, 0.09, 0.02, 0.1, 0xffffff), part(new THREE.SphereGeometry(0.05, 14, 7, 0, Math.PI * 2, 0, Math.PI / 2).translate(X - 0.12, 1.268, z1 - 0.4), 0xe9b84a, chrome));
  return parts;
}

// Striped cloth over the window: sloping strips that end in half rounds
function awning() {
  const parts = [], [z0, z1] = [HATCH.z[0] - 0.1, HATCH.z[1] + 0.1], count = 12, d = (z1 - z0) / count, top = [-0.94, 2.27], end = [-1.62, 2.06];
  for (let i = 0; i < count; i++) {
    const z = z0 + d * i, tint = i % 2 ? 0xffffff : 0xff5d92, sag = (t) => -Math.sin(t * Math.PI) * 0.035;
    const strip = new THREE.PlaneGeometry(d, 1, 1, 6), p = strip.attributes.position;
    for (let k = 0; k < p.count; k++) { const t = 0.5 - p.getY(k); p.setXYZ(k, mix(top[0], end[0], t), mix(top[1], end[1], t) + sag(t), z + d / 2 + p.getX(k)); }
    strip.computeVertexNormals();
    const under = strip.clone();
    under.index.array.reverse();
    under.attributes.normal.array.forEach((v, k, list) => { list[k] = -v; });
    parts.push(part(strip, tint, matt), part(under, tint, matt));
    // The flap that hangs down, seen from both sides
    const flap = new THREE.Shape();
    flap.moveTo(-d / 2, 0);
    flap.lineTo(-d / 2, -0.07);
    flap.absarc(0, -0.07, d / 2, Math.PI, Math.PI * 2);
    flap.lineTo(d / 2, 0);
    parts.push(part(new THREE.ExtrudeGeometry(flap, { depth: 0.008, bevelEnabled: false, curveSegments: 8 }).rotateY(-Math.PI / 2).translate(end[0], end[1], z + d / 2), tint, matt));
  }
  for (const z of [z0 + 0.03, z1 - 0.03]) parts.push(rod([-0.96, 1.86, z], [end[0] + 0.02, end[1] - 0.012, z], 0.011, SILVER, chrome));
  parts.push(rod([end[0], end[1], z0], [end[0], end[1], z1], 0.014, SILVER, chrome));
  return parts;
}

// Whipped cream along the edge of the roof, the big cone, loudspeakers for the tune, a hatch, lamps
function roof(body) {
  const parts = [], y = 2.42, ring = [];
  for (const x of steps(-0.42, 0.42, 5)) ring.push(body.front.lifted(x, y, 0.01), body.rear.lifted(x, y, 0.01));
  for (const z of steps(-2.52, 1.5, 25)) ring.push(body.left.lifted(-z, y, 0.01), body.right.lifted(z, y, 0.01));
  ring.forEach((p, i) => parts.push(part(new THREE.SphereGeometry(0.088 + (i % 3) * 0.008, 10, 7).scale(1, 0.85, 1).translate(p.x, p.y, p.z), 0xfffaf0)));
  parts.push(can(0, 2.72, CONE.z, 0.5, 0.12, SILVER, chrome, 0.46));
  for (const s of [-1, 1]) {
    const horn = new THREE.LatheGeometry([[0.028, 0], [0.034, 0.1], [0.06, 0.18], [0.115, 0.25], [0.122, 0.255], [0.11, 0.246], [0.05, 0.17], [0, 0.14]].map(([r, h]) => new THREE.Vector2(r, h)), 20).rotateX(Math.PI / 2).translate(s * 0.5, 2.78, 1.12);
    parts.push(part(horn, SILVER, chrome), box(s * 0.5, 2.71, 1.17, 0.05, 0.12, 0.05, SILVER, chrome), ball(s * 0.32, 2.65, 1.5, 0.035, AMBER, LAMP.marker, 0.7));
  }
  parts.push(part(pill(0.62, 0.62, 0.1).rotateX(-Math.PI / 2).translate(0, 2.71, -1.0), WHITE), part(pill(0.46, 0.46, 0.06).rotateX(-Math.PI / 2).translate(0, 2.77, -1.0), 0x7f8a92, gloss), can(0.3, 2.74, -1.9, 0.11, 0.14, STEEL, chrome), can(0.3, 2.83, -1.9, 0.16, 0.035, STEEL, chrome));
  return parts;
}

const DRIVER = { WALL: 0.9, FLOOR: 0.7, CEILING: 2.2, BACK: 0.72, FRONT: 2.36, DASH: 1.3, SEAT: 1.0, BELT: 1.36, X: 0.44, glass: [1.38, 2.02, 0.98, 1.8, 2.04], mate: 0, dress: { cloth: 0xf4f2ec } };

const iceCreamVanGeometry = () => saved('ice cream van', () => {
  const body = shell();
  return mergeGeometries([...body.parts, ...face(body), ...back(body), ...sides(body), ...kitchen(), ...awning(), ...roof(body)]);
});

// The big ice cream that turns on the roof, on a plate with lamps
function iceCreamConeGeometry() {
  const parts = swirlCone().map((shape) => part(shape.geometry.scale(CONE.size, CONE.size, CONE.size), shape.tint, shape.gloss ? gloss : undefined));
  parts.push(can(0, 0.02, 0, 0.42, 0.06, PAINT), can(0, 0.16, 0, 0.13, 0.26, SILVER, chrome, 0.2));
  for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; parts.push(ball(Math.cos(a) * 0.36, 0.06, Math.sin(a) * 0.36, 0.035, i % 2 ? AMBER : 0xffe9b0, LAMP.marker)); }
  return mergeGeometries(parts);
}

// Whitewall tyre, painted rim with a chrome cap
function iceCreamWheelGeometry(side) {
  const R = ICE_CREAM_VAN.wheelRadius, spin = (points, tint, lamp) => part(new THREE.LatheGeometry(points.map(([r, x]) => new THREE.Vector2(r, x)), 32).rotateZ(-side * Math.PI / 2), tint, lamp);
  const parts = [
    spin([[0.2, -0.1], [R - 0.05, -0.105], [R - 0.012, -0.085], [R, -0.05], [R, 0.05], [R - 0.012, 0.085], [R - 0.04, 0.102]], 0x141414, matt),
    spin([[R - 0.04, 0.102], [R - 0.055, 0.106], [0.25, 0.106], [0.24, 0.1]], 0xf2efe6, matt), spin([[0.24, 0.1], [0.236, 0.075], [0.2, 0.06], [0.15, 0.062], [0.11, 0.075]], PAINT), spin([[0.24, 0.104], [0.232, 0.108], [0.224, 0.09]], SILVER, chrome),
    spin([[0.12, 0.07], [0.112, 0.092], [0.075, 0.115], [0.03, 0.124], [0.001, 0.126]], SILVER, chrome)
  ];
  for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; parts.push(part(new THREE.CylinderGeometry(0.022, 0.022, 0.006, 12).rotateZ(Math.PI / 2).translate(side * 0.064, Math.cos(a) * 0.175, Math.sin(a) * 0.175), 0x141414, matt)); }
  for (let i = 0; i < 44; i++) parts.push(part(new THREE.BoxGeometry(0.17, 0.006, 0.012).translate(0, R, 0).rotateX(i / 44 * Math.PI * 2), 0x0b0b0b, matt));
  return mergeGeometries(parts);
}

const createIceCreamMaterial = () => createFleetMaterial(lettering(SIZE, SIZE, iceCreamArt((HIGH - WAIST) / (HIGH - LOW))), 0.7, tracedCab(DRIVER), { painted: true });

export { CONE, ICE_CREAM_VAN, createIceCreamMaterial, iceCreamConeGeometry, iceCreamVanGeometry, iceCreamWheelGeometry };
