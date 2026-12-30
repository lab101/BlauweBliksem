import * as THREE from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { ball, block, hoop, knob, piece, pipe, rod } from './cockpit-parts.js';
import { gaugeHood } from './cockpit-dials.js';
import { EXTRAS } from './cockpit-extras.js';
import { mirrorPane, print } from './cockpit-prints.js';
import { rearParts } from './cockpit-rear.js';
import { SHAPES, seat } from './cockpit-seats.js';
import { shaded } from './cockpit-shade.js';
import { acrossCar, alongSide, limb, line, pillow, seam, sweep } from './cockpit-shapes.js';
import { SKIN } from './cockpit-skins.js';
import { TRIMS } from './cockpit-trims.js';
import { column } from './cockpit-wheel.js';

const WINDSHIELD = 1.12, FRONT = 0.7, ROOF = 0.4, FLOOR = -1.02; // m ahead of the eye and above it
const SEAT = [-0.62, -0.12]; // how high one sits, and where the back starts
const UP = Math.PI / 2; // turns a print to look up
const { plastic, leather, carpet, lining, brushed } = SKIN;

// The measures of a cabin around the driver's eye. L, R: its sides, M: its middle, y: the top of the dashboard
function measure(s) {
  const L = s.wide - s.eye[0], R = -s.wide - s.eye[0], y = -s.sill;
  return { L, R, M: -s.eye[0] - 0.02, y, front: FRONT, foot: s.tall ? 1 : WINDSHIELD, up: s.tall ? 0.52 : ROOF, back: s.tall ? 0.82 : 0.42, floor: FLOOR, seatY: SEAT[0], seatZ: SEAT[1] };
}

function dashboard(s, t, { L, R, M, y, front, foot }) {
  const r = s.upright ? 0.02 : 0.045, [stripSkin, stripHex, stripGloss] = t.strip, soft = t.dash === leather ? 0.3 : 0.2;
  const roll = line(0, UP, 7).map((a) => [front + r - Math.sin(a) * r, y - r + Math.cos(a) * r]);
  const parts = [
    // A padded top that rolls over the edge, a band with the vents, a strip, and a part that slopes away to the knees
    acrossCar([[foot + 0.06, y - 0.07], [foot + 0.01, y - 0.02], [foot - 0.06, y - 0.004], [foot - 0.18, y + 0.003], [front + 0.13, y + 0.002], ...roll, [front + 0.004, y - r - 0.004], [front + 0.012, y - r - 0.008]], R, L, s.dash, { skin: t.dash, gloss: soft }),
    acrossCar([[front + 0.012, y - r - 0.004], [front + 0.007, y - 0.06], [front + 0.007, y - 0.122]], R, L, s.lower, { gloss: 0.24 }),
    acrossCar([[front + 0.007, y - 0.12], [front - 0.004, y - 0.123], [front - 0.007, y - 0.128], [front - 0.007, y - 0.156], [front - 0.004, y - 0.161], [front + 0.012, y - 0.163]], R, L, stripHex, { skin: stripSkin, gloss: stripGloss }),
    acrossCar([[front + 0.012, y - 0.162], [front + 0.002, y - 0.172], [front + 0.002, y - 0.2], [front + 0.016, y - 0.27], [front + 0.05, y - 0.38], [front + 0.13, y - 0.5], [front + 0.26, y - 0.56], [foot + 0.1, y - 0.56]], R, L, s.lower, { skin: t.dash === leather ? leather : plastic, gloss: 0.22 }),
    block([L - R, 0.0028, 0.004], [(L + R) / 2, y - 0.1185, front - 0.0015], s.metal, { gloss: 0.9, r: 0.001 }), block([L - R, 0.0028, 0.004], [(L + R) / 2, y - 0.1635, front - 0.0005], s.metal, { gloss: 0.9, r: 0.001 })
  ];
  const mid = r * 0.29;
  if (t.dash === leather) for (const d of [0, 0.011]) parts.push(seam([R + 0.03, y - mid * 0.35 - d * 0.3 + 0.0008, front + mid * 1.35 - d], [L - 0.03, y - mid * 0.35 - d * 0.3 + 0.0008, front + mid * 1.35 - d], t.thread));
  else parts.push(block([L - R - 0.04, 0.003, 0.004], [(L + R) / 2, y + 0.0015, front + 0.075], 0x08090a, { r: 0.001 }));
  // Where the warm air comes out along the windshield, and the speakers
  parts.push(block([L - R - 0.3, 0.004, 0.034], [(L + R) / 2, y - 0.003, foot - 0.075], 0x060708, { r: 0.002 }));
  for (const x of line(R + 0.18, L - 0.18, 38)) parts.push(block([0.003, 0.006, 0.032], [x, y - 0.002, foot - 0.075], s.lower, { r: 0.001 }));
  for (const x of [L - 0.13, R + 0.13]) parts.push(print('grille', [0.13, 0.06], [x, y + 0.0046, front + 0.24], { turn: [UP, 0] }), hoop(0.036, 0.0022, [x, y + 0.005, front + 0.24], 0x0a0b0c, { turn: [UP, 0] }));
  // Glove box: a lid with a gap around it
  const box = R + 0.29, tilt = [-0.2, 0];
  parts.push(pillow([0.4, 0.155, 0.012], [box, y - 0.262, front + 0.013], 0x050607, { r: 0.012, k: 2, turn: tilt }), pillow([0.392, 0.147, 0.018], [box, y - 0.262, front + 0.0115], s.lower, { r: 0.01, k: 4, turn: tilt, skin: t.dash === leather ? leather : plastic, gloss: 0.26 }));
  parts.push(pillow([0.085, 0.02, 0.012], [box, y - 0.214, front - 0.004], s.metal, { r: 0.006, k: 2, gloss: 0.88 }), knob(0.006, 0.006, [box + 0.065, y - 0.214, front - 0.002], 0xb9c0c6, { gloss: 0.9 }));
  if (t.dash === leather) parts.push(seam([box - 0.18, y - 0.2, front - 0.0055], [box + 0.18, y - 0.2, front - 0.0055], t.thread));
  // Lamp switch, and the lid of the fuses on the driver's side
  parts.push(knob(0.021, 0.012, [L - 0.09, y - 0.215, front - 0.002], s.metal, { gloss: 0.85 }), knob(0.0165, 0.02, [L - 0.09, y - 0.215, front - 0.006], 0x17191c, { gloss: 0.5 }), block([0.003, 0.02, 0.004], [L - 0.09, y - 0.215, front - 0.017], 0xe9edf0, { glow: 0.4, r: 0.001 }));
  for (const k of [0, 1, 2]) parts.push(pillow([0.03, 0.022, 0.01], [L - 0.15 - k * 0.036, y - 0.215, front - 0.001], 0x191b1f, { r: 0.004, k: 2, gloss: 0.4 }), block([0.012, 0.002, 0.002], [L - 0.15 - k * 0.036, y - 0.21, front - 0.0065], [0xffb300, 0xe9edf0, 0x3cff6a][k], { glow: 0.7, r: 0.0008 }));
  return parts;
}

// Buttons for the air in the middle
function stack(s, t, { M, y, front }) {
  const dial = (x, h, r) => [knob(r + 0.004, 0.01, [x, h, front - 0.008], s.metal, { gloss: 0.9 }), knob(r, 0.024, [x, h, front - 0.016], 0x15171a, { gloss: 0.42 }), hoop(r * 0.94, 0.0016, [x, h, front - 0.027], s.metal, { gloss: 0.9 }), block([0.0026, r * 0.6, 0.002], [x, h + r * 0.55, front - 0.0285], 0xe9edf0, { glow: 0.5, r: 0.0008 })];
  if (t.stack === 'none') return [];
  if (t.stack === 'sport') return [pillow([0.3, 0.1, 0.03], [M, y - 0.235, front + 0.006], 0x3a3d42, { r: 0.012, k: 4, skin: SKIN.carbon, gloss: 0.6 }), ...[-0.095, 0, 0.095].flatMap((x) => dial(M + x, y - 0.235, 0.027)), print('hazard', [0.026, 0.026], [M, y - 0.142, front - 0.0085], { glow: 0.3 })];
  return [
    pillow([0.33, 0.135, 0.03], [M, y - 0.268, front + 0.004], 0x0d0e11, { r: 0.012, k: 3, gloss: 0.58 }), print('climate', [0.212, 0.0663], [M, y - 0.29, front - 0.0122], { glow: 0.55 }),
    ...[-1, 1].flatMap((side) => dial(M + side * 0.134, y - 0.29, 0.019)), print('hazard', [0.034, 0.034], [M, y - 0.085, front - 0.0015], { glow: 0.3 }), pillow([0.042, 0.042, 0.008], [M, y - 0.085, front + 0.003], 0x0a0b0d, { r: 0.004, k: 2 })
  ];
}

// Between the seats: the tunnel with a gear lever, two cup holders and an arm rest
function console_(s, t, { M, y, front, floor }) {
  const top = y - 0.42, parts = [], skin = t.dash === leather ? leather : plastic, [stripSkin, stripHex, stripGloss] = t.strip;
  if (t.gear === 'dash') {
    parts.push(pillow([0.12, 0.14, 0.05], [M + 0.02, y - 0.4, front + 0.03], s.lower, { r: 0.02, k: 3, turn: [-0.5, 0] }), limb([[M + 0.02, y - 0.39, front + 0.01], [M + 0.02, y - 0.33, front - 0.09]], [[0.018, 0.018], [0.015, 0.015]], s.metal, { up: [0, 1, 0], gloss: 0.85 }), pillow([0.05, 0.075, 0.045], [M + 0.02, y - 0.315, front - 0.11], 0x15171a, { r: 0.02, k: 3, skin: leather, turn: [-0.5, 0] }), print('prnd', [0.018, 0.061], [M + 0.072, y - 0.385, front - 0.008], { glow: 0.6, turn: [-0.5, 0] }));
    return parts;
  }
  if (t.gear === 'none' || t.seat.bench) return parts;
  parts.push(limb([[M, top - 0.13, -0.42], [M, top - 0.13, 0.1], [M, top - 0.13, 0.42], [M, top - 0.1, 0.6], [M, y - 0.36, 0.78]], [[0.23, 0.26], [0.23, 0.26], [0.23, 0.26], [0.24, 0.26], [0.27, 0.24]], s.lower, { up: [0, 1, 0], square: 7, steps: 6, around: 28, skin, gloss: 0.24 }));
  parts.push(pillow([0.17, 0.5, 0.012], [M, top + 0.0045, 0.28], stripHex, { r: 0.02, k: 4, turn: [-UP, 0], skin: stripSkin, gloss: stripGloss }), pillow([0.178, 0.508, 0.01], [M, top + 0.003, 0.28], s.metal, { r: 0.022, k: 2, turn: [-UP, 0], gloss: 0.85 }));
  for (const z of [0.1, 0.19]) parts.push(hoop(0.036, 0.0032, [M - 0.028, top + 0.011, z], s.metal, { gloss: 0.9, turn: [UP, 0] }), piece(new THREE.CircleGeometry(0.035, 28).rotateX(-UP).translate(M - 0.028, top + 0.0118, z), 0x040505));
  parts.push(pillow([0.2, 0.3, 0.075], [M, top + 0.05, -0.17], t.seat.hex, { r: 0.028, k: 8, turn: [-UP, 0], skin: leather, gloss: 0.32 }), block([0.19, 0.05, 0.28], [M, top + 0.01, -0.17], s.lower), ...[-0.085, 0.085].map((x) => seam([M + x, top + 0.0872, -0.3], [M + x, top + 0.0872, -0.04], t.thread)));
  if (t.gear === 'stick') {
    const z = 0.4, folds = [[0.062, 0], [0.056, 0.012], [0.058, 0.018], [0.046, 0.032], [0.048, 0.038], [0.034, 0.052], [0.035, 0.057], [0.018, 0.08], [0.012, 0.09]].map(([r, h]) => new THREE.Vector2(r, h));
    parts.push(piece(new THREE.LatheGeometry(folds, 28).translate(M, top + 0.01, z), 0x15161a, { skin: leather, gloss: 0.3 }), hoop(0.063, 0.0045, [M, top + 0.012, z], s.metal, { gloss: 0.9, turn: [UP, 0] }));
    parts.push(rod([M, top + 0.08, z], [M, top + 0.148, z - 0.012], 0.0068, s.metal, { gloss: 0.92 }), ball(0.027, [M, top + 0.166, z - 0.015], 0x17181b, { scale: [1, 1.08, 1], skin: leather, gloss: 0.4 }), hoop(0.0195, 0.0025, [M, top + 0.146, z - 0.012], s.metal, { gloss: 0.92, turn: [UP, 0] }), print('gates', [0.034, 0.034], [M, top + 0.1932, z - 0.021], { round: true, glow: 0.1, turn: [UP - 0.25, 0] }));
    parts.push(limb([[M + 0.075, top + 0.02, 0.19], [M + 0.075, top + 0.05, 0.05], [M + 0.075, top + 0.066, -0.03]], [[0.026, 0.02], [0.022, 0.02], [0.03, 0.028]], 0x15161a, { up: [0, 1, 0], steps: 4, skin: leather, gloss: 0.35 }), knob(0.0065, 0.014, [M + 0.075, top + 0.0675, -0.037], s.metal, { gloss: 0.9 }));
  } else if (t.gear === 'selector') {
    const z = 0.41;
    parts.push(pillow([0.075, 0.14, 0.012], [M - 0.012, top + 0.0095, z], 0x090a0c, { r: 0.012, k: 2, turn: [-UP, 0], gloss: 0.6 }), print('prnd', [0.021, 0.0714], [M + 0.05, top + 0.0125, z], { glow: 0.6, turn: [UP, 0] }));
    parts.push(limb([[M - 0.012, top + 0.012, z - 0.012], [M - 0.012, top + 0.07, z - 0.02]], [[0.02, 0.028], [0.015, 0.02]], s.metal, { gloss: 0.9 }), pillow([0.046, 0.085, 0.052], [M - 0.012, top + 0.105, z - 0.026], 0x17181b, { r: 0.021, k: 4, skin: leather, gloss: 0.36, turn: [-0.2, 0], narrow: -0.2 }), pillow([0.032, 0.004, 0.034], [M - 0.012, top + 0.148, z - 0.035], s.metal, { r: 0.002, k: 2, gloss: 0.88, turn: [-0.2, 0] }));
  } else [['R', 0xe9edf0], ['A', 0xffb300], ['M', 0xe9edf0]].forEach(([, hex], i) => parts.push(knob(0.021, 0.014, [M, top + 0.014, 0.46 - i * 0.055], 0x17191c, { gloss: 0.5, turn: [UP, 0] }), hoop(0.02, 0.0018, [M, top + 0.0215, 0.46 - i * 0.055], hex, { glow: 0.5, gloss: 0.6, turn: [UP, 0] })));
  return parts;
}

// The inside of a door, from the window down. side: 1 left, -1 right
function door(s, t, { L, R, y, front, up, back, floor }, side) {
  const x = side > 0 ? L : R, z0 = -0.54, z1 = front + 0.28, [stripSkin, stripHex, stripGloss] = t.strip, soft = t.dash === leather ? 0.3 : 0.2, inward = [0, side * UP], at = (q, h, z) => [x - side * q, y + h, z];
  const along = (profile, hex, look) => alongSide(profile.map(([q, h]) => [q, y + h]), x, side, z0, z1, hex, look), rests = (z) => Math.min(1, Math.max(0, Math.min((z + 0.4) / 0.14, (0.5 - z) / 0.16)));
  const smooth = (v) => v * v * (3 - 2 * v), parts = [
    along([[-0.07, -0.034], [-0.05, -0.016], [-0.015, -0.006], [0.015, -0.008], [0.036, -0.02], [0.046, -0.04], [0.047, -0.062], [0.036, -0.068]], s.dash, { skin: t.dash, gloss: soft }),
    along([[0.036, -0.066], [0.043, -0.068], [0.045, -0.073], [0.045, -0.094], [0.043, -0.099], [0.034, -0.101]], stripHex, { skin: stripSkin, gloss: stripGloss }),
    along([[0.034, -0.1], [0.026, -0.115], [0.026, -0.18], [0.032, -0.205]], t.seat.inner, { skin: t.seat.skin, gloss: 0.2 }),
    along([[0.032, -0.204], [0.07, -0.206], [0.092, -0.212], [0.1, -0.228], [0.096, -0.25], [0.07, -0.285], [0.036, -0.31]], t.seat.hex, { skin: leather, gloss: 0.3, sharp: 2 }),
    along([[0.036, -0.309], [0.04, -0.4], [0.044, -0.47], [0.074, -0.485], [0.08, -0.5], [0.078, -0.63], [0.05, -0.7], [0.02, floor - y]], s.lower, { gloss: 0.22 })
  ];
  // The arm rest ends before the doorpost
  const rest = parts[3].attributes.position;
  for (let i = 0; i < rest.count; i++) {
    const q = side * (x - rest.getX(i)), share = smooth(rests(rest.getZ(i)));
    rest.setX(i, x - side * (0.034 + (q - 0.034) * share));
  }
  parts[3].computeVertexNormals();
  if (t.dash === leather) parts.push(seam(at(0.0475, -0.05, z0 + 0.02), at(0.0475, -0.05, front - 0.02), t.thread));
  parts.push(seam(at(0.094, -0.2085, -0.22), at(0.094, -0.2085, 0.3), t.thread));
  // The rubber along the window, and the gap between the door and the dashboard
  parts.push(rod(at(-0.012, -0.004, z0), at(-0.012, -0.004, z1), 0.006, 0x08090a));
  // Handle in its hollow, the grip to pull, switches or a crank for the window, the knob that locks
  parts.push(pillow([0.13, 0.052, 0.012], at(0.026, -0.147, 0.47), 0x07080a, { r: 0.02, k: 3, turn: inward }), limb([at(0.034, -0.143, 0.52), at(0.043, -0.144, 0.48), at(0.04, -0.148, 0.425)], [[0.02, 0.01], [0.022, 0.008], [0.016, 0.007]], s.metal, { up: [side, 0, 0], steps: 5, gloss: 0.92 }));
  parts.push(limb([at(0.034, -0.135, 0.12), at(0.066, -0.15, 0.17), at(0.07, -0.158, 0.27), at(0.036, -0.15, 0.34)], [[0.022, 0.014], [0.02, 0.015], [0.02, 0.015], [0.022, 0.014]], s.lower === s.dash ? s.metal : s.dash, { up: [side, 0, 0], steps: 6, skin: t.dash, gloss: 0.34 }));
  parts.push(knob(0.0055, 0.03, at(0.0, 0.006, -0.44), 0x15171a, { turn: [UP, 0] }));
  if (t.crank) parts.push(knob(0.02, 0.014, at(0.036, -0.165, -0.02), s.metal, { gloss: 0.88, turn: inward }), limb([at(0.046, -0.165, -0.02), at(0.056, -0.118, 0.055)], [[0.016, 0.008], [0.012, 0.007]], s.metal, { up: [side, 0, 0], gloss: 0.88 }), ball(0.0135, at(0.066, -0.115, 0.06), 0x15171a, { gloss: 0.5 }));
  else parts.push(print('windows', side > 0 ? [0.052, 0.082] : [0.034, 0.05], at(0.064, -0.2025, 0.23), { turn: [UP, 0], glow: 0.3 }));
  // Speaker with its ring, and the pocket below
  parts.push(print('grille', [0.15, 0.15], at(0.046, -0.4, 0.53), { round: true, turn: [0, side * UP] }), hoop(0.077, 0.0048, at(0.044, -0.4, 0.53), s.metal, { gloss: 0.7, turn: inward }));
  parts.push(block([0.012, 0.012, 0.66], at(0.06, -0.4825, 0.04), 0x050607, { r: 0.004 }));
  // The doorpost behind it with its belt, and the pillars beside the windshield
  parts.push(limb([at(0.02, -0.02, -0.6), at(0.045, (up - y) * 0.6, -0.61), at(0.08, up - y, -0.62)], [[0.11, 0.05], [0.1, 0.045], [0.1, 0.045]], t.roof, { up: [side, 0, 0], steps: 4, skin: lining, gloss: 0.1 }));
  parts.push(limb([at(0.02, floor - y, -0.6), at(0.02, -0.02, -0.6)], [[0.14, 0.06], [0.12, 0.055]], s.lower, { up: [side, 0, 0] }), pillow([0.035, 0.06, 0.018], at(0.076, up - y - 0.16, -0.6), 0x15171a, { r: 0.008, k: 2, turn: inward, gloss: 0.4 }));
  parts.push(limb([at(0.076, up - y - 0.17, -0.595), at(0.06, -0.35, -0.55)], [[0.045, 0.003], [0.045, 0.003]], 0x15161a, { up: [side, 0, 0], skin: SKIN.fabric }));
  return parts;
}

function pillars(s, t, { L, R, y, foot, up, back }) {
  const parts = [];
  for (const [x, side] of [[L, 1], [R, -1]]) {
    const low = [x - side * 0.004, y - 0.02, foot], high = [x - side * 0.09, up, back], mid = low.map((v, i) => (v + high[i]) / 2 + (i === 1 ? 0.012 : 0));
    parts.push(limb([low, mid, high], [[0.062, 0.05], [0.054, 0.046], [0.066, 0.05]], t.roof, { up: [side * 0.5, 0, -1], steps: 6, square: 2.6, skin: lining, gloss: 0.12 }));
    parts.push(limb([low, mid, high].map(([a, b, c]) => [a + side * 0.024, b + 0.004, c + 0.026]), [[0.03, 0.02], [0.03, 0.02], [0.03, 0.02]], 0x08090a, { steps: 4, around: 8 }));
    parts.push(rod([x, y - 0.02, 0.86], [x, up - 0.1, 0.62 + (back - 0.42)], 0.011, 0x101113));
    // The three-cornered cover behind the mirror
    if (s.bonnet) parts.push(pillow([0.12, 0.075, 0.016], [x - side * 0.002, y + 0.015, 0.83], 0x0f1012, { r: 0.008, k: 2, narrow: 0.5, turn: [0, side * UP] }));
  }
  return parts;
}

// Roof lining, sun visors, reading lamps, handles and the mirror
function overhead(s, t, { L, R, M, up, back }, rear) {
  const mid = (L + R) / 2, half = (L - R) / 2 - 0.05, parts = [
    sweep([[rear, up - 0.01], [rear + 0.12, up + 0.035], [back - 0.14, up + 0.045], [back - 0.02, up + 0.026], [back + 0.03, up - 0.004]], line(mid - half, mid + half, 24), ([z, h], x) => [x, h - 0.05 * Math.abs((x - mid) / half) ** 4, z], t.roof, { skin: lining, gloss: 0.08, sharp: 2 }),
    limb([[R + 0.07, up - 0.002, back + 0.012], [L - 0.07, up - 0.002, back + 0.012]], [[0.036, 0.05], [0.036, 0.05]], t.roof, { up: [0, 0, 1], skin: lining, gloss: 0.1 })
  ];
  for (const [x, side] of [[L, 1], [R, -1]]) parts.push(limb([[x - side * 0.088, up, back], [x - side * 0.085, up + 0.02, (back + rear) / 2], [x - side * 0.09, up, rear]], [[0.05, 0.05], [0.05, 0.05], [0.05, 0.05]], t.roof, { up: [0, 1, 0], steps: 4, skin: lining, gloss: 0.1 }));
  for (const [x, own] of [[0, 1], [2 * M, 0]]) {
    parts.push(pillow([0.36, 0.145, 0.018], [x, up + 0.008, back - 0.1], t.roof, { r: 0.009, k: 4, turn: [UP - 0.1, 0], skin: lining, gloss: 0.12 }), rod([x + (own ? 0.19 : -0.19), up + 0.012, back - 0.035], [x - (own ? 0.18 : -0.18), up + 0.012, back - 0.035], 0.0045, 0x8d949b, { gloss: 0.7 }));
    if (!own && !s.tall) parts.push(print('visor', [0.12, 0.04], [x, up - 0.0035, back - 0.1], { turn: [-UP - 0.1, 0] }));
  }
  parts.push(pillow([0.16, 0.2, 0.03], [M, up + 0.028, back - 0.22], s.lower, { r: 0.014, k: 3, turn: [UP, 0], gloss: 0.35 }), ...[-0.045, 0.045].map((x) => pillow([0.05, 0.04, 0.01], [M + x, up + 0.013, back - 0.19], 0xfff0d8, { r: 0.005, k: 2, turn: [UP, 0], glow: 0.5, gloss: 0.7 })), ...[-0.05, 0, 0.05].map((x) => block([0.03, 0.006, 0.014], [M + x, up + 0.012, back - 0.255], 0x15171a, { r: 0.002 })));
  parts.push(limb([[R + 0.12, up - 0.012, 0.18], [R + 0.135, up - 0.05, 0.13], [R + 0.135, up - 0.05, -0.02], [R + 0.12, up - 0.012, -0.07]], [[0.02, 0.012], [0.018, 0.013], [0.018, 0.013], [0.02, 0.012]], s.lower, { up: [1, 0, 0], steps: 5 }));
  if (s.tall) return parts;
  const turn = [0.02, -0.24], at = [M, 0.18, 0.55];
  parts.push(limb([[M, up + 0.0, 0.5], [M, 0.26, 0.565], [M, 0.19, 0.566]], [[0.03, 0.02], [0.016, 0.016], [0.02, 0.016]], 0x101215, { up: [1, 0, 0], steps: 4 }), pillow([0.045, 0.022, 0.03], [M, up - 0.02, 0.505], 0x101215, { r: 0.008, k: 2 }));
  parts.push(pillow([0.245, 0.068, 0.032], at, 0x101215, { r: 0.0155, k: 4, turn, gloss: 0.42 }), mirrorPane([0.226, 0.052], [M + 0.004, 0.18, 0.5328], 1, turn), limb([[M, 0.146, 0.548], [M, 0.134, 0.536]], [[0.022, 0.012], [0.018, 0.01]], 0x08090a, { up: [1, 0, 0] }));
  return parts;
}

function floorParts(s, t, { L, R, M, y, floor, foot, seatY, seatZ }, rear) {
  const mid = (L + R) / 2, parts = [
    sweep([[rear, floor], [foot - 0.12, floor], [foot - 0.02, floor + 0.05], [foot + 0.06, floor + 0.2], [foot + 0.08, y - 0.5]].reverse(), line(R, L, 20), ([z, h], x) => [x, h, z], t.mat, { skin: carpet, gloss: 0 }),
    ...[0, 2 * M].flatMap((x) => [pillow([0.44, 0.5, 0.014], [x, floor + 0.009, 0.62], t.mat, { r: 0.006, k: 8, turn: [-UP, 0], skin: carpet, gloss: 0 }), pillow([0.452, 0.512, 0.01], [x, floor + 0.007, 0.62], t.edge, { r: 0.005, k: 2, turn: [-UP, 0], gloss: 0.2 })])
  ];
  // Pedals with rubber
  const pedal = (x, w, h, z, dy) => [limb([[x, y - 0.42, z + 0.06], [x, floor + dy + 0.03, z + 0.04]], [[0.016, 0.01], [0.016, 0.01]], 0x55595e, { gloss: 0.6 }), pillow([w, h, 0.014], [x, floor + dy, z + 0.02], s.metal, { r: 0.006, k: 2, turn: [0.5, Math.PI], gloss: 0.8 }), ...line(-1, 1, 4).map((i) => block([w * 0.86, 0.005, 0.006], [x, floor + dy + i * h * 0.36, z + 0.0115 + i * h * 0.17], 0x08090a, { r: 0.002, turn: [-0.5, 0] }))];
  parts.push(...pedal(-0.13, 0.055, 0.15, foot - 0.12, 0.11), ...pedal(-0.02, 0.085, 0.07, foot - 0.15, 0.17));
  if (t.gear === 'stick') parts.push(...pedal(0.11, 0.07, 0.07, foot - 0.15, 0.17));
  return parts;
}

function frontSeats(s, t, { L, R, M, seatY, seatZ, floor }) {
  const look = { thread: t.thread, ...t.seat }, shape = SHAPES[t.seat.shape], parts = seat(look, shape, [0, seatY, seatZ], { belt: -1 });
  if (s.tall && s.extras.includes('fareBox')) return [...parts, block([0.4, 0.2, 0.4], [0, floor + 0.1, seatZ + 0.22], s.lower)];
  if (t.seat.bench) return [...parts, ...seat(look, { ...shape, wide: 0.4 }, [M, seatY, seatZ]), ...seat(look, shape, [2 * M, seatY, seatZ], { belt: 1 })];
  return [...parts, ...seat(look, shape, [2 * M, seatY, seatZ], { belt: 1 })];
}

const wipers = ({ M, y, foot }) => [[0.3, -0.25], [M - 0.1, M - 0.6]].flatMap(([a, b]) => [rod([a, y - 0.012, foot + 0.05], [b, y + 0.026, foot + 0.022], 0.0042, 0x0c0d0f), limb([[a - 0.02, y - 0.004, foot + 0.042], [b - 0.03, y + 0.034, foot + 0.016]], [[0.004, 0.014], [0.004, 0.014]], 0x08090a, { around: 8 })]);

// Mirrors outside the doors: shells in the car's colour, their arms and glass
const mirrorAt = ({ wide, eye: [ex], sill }, side) => [-ex + side * (wide + 0.16), -sill + 0.09, 0.84];
const mirrorShells = (s) => [-1, 1].map((side) => pillow([0.178, 0.12, 0.09], mirrorAt(s, side), 0xffffff, { r: 0.042, k: 4, turn: [0, side * 0.2], narrow: 0.12 }));
const mirrorArms = (s) => [-1, 1].flatMap((side) => {
  const [x, y, z] = mirrorAt(s, side), turn = [0, side * 0.2];
  return [limb([[x - side * 0.05, y - 0.05, z + 0.01], [x - side * 0.12, y - 0.075, z + 0.012], [x - side * 0.17, y - 0.082, z + 0.01]], [[0.05, 0.024], [0.045, 0.022], [0.05, 0.03]], 0x15171a, { steps: 4 }), pillow([0.158, 0.1, 0.012], [x - side * 0.009, y, z - 0.041], 0x0c0d0f, { r: 0.022 * 0.27, k: 3, turn: [0, side * 0.2] }), mirrorPane([0.146, 0.088], [x - side * 0.0105, y, z - 0.0482], 0, turn, -side)];
});

// Everything around the driver of a vehicle, as geometry for each material
function cabinParts(kind, s) {
  const t = TRIMS[kind], m = measure(s), place = { L: m.L, R: m.R, M: m.M, y: m.y, front: m.front - 0.014, top: m.foot }, { parts: behind, rear, lid } = rearParts(s, t, m);
  const parts = [
    ...dashboard(s, t, m), ...stack(s, t, m), ...console_(s, t, m), ...door(s, t, m, 1), ...door(s, t, m, -1), ...pillars(s, t, m), ...overhead(s, t, m, rear), ...floorParts(s, t, m, rear), ...frontSeats(s, t, m),
    ...column(s, m.y, m.front), ...wipers(m), ...gaugeHood(kind, s, t, m), ...behind, ...s.extras.flatMap((name) => EXTRAS[name](s, place)), ...(s.bonnet ? mirrorArms(s) : [])
  ];
  const of = (name) => parts.filter((g) => g.userData.kind === name), prints = of('print'), mirrors = of('mirror');
  const bare = (g) => { for (const name of ['color', 'finish']) g.deleteAttribute(name); return g; };
  return {
    solid: shaded(parts.filter((g) => !g.userData.kind)), print: mergeGeometries(prints), mirror: mirrors.length ? mergeGeometries(mirrors) : null,
    paint: s.bonnet ? mergeGeometries([...mirrorShells(s), ...(lid ? [lid] : [])].map(bare)) : null
  };
}

export { FRONT, WINDSHIELD, cabinParts, measure };
