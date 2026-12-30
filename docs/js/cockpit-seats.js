import * as THREE from 'three/webgpu';
import { block, knob, piece, rod } from './cockpit-parts.js';
import { limb, pillow, stitches } from './cockpit-shapes.js';
import { SKIN } from './cockpit-skins.js';

const { leather, fabric } = SKIN;
const groove = (v, count, deep, wide = 0.05) => { const f = (v * 0.5 + 0.5) * count, d = Math.abs(f - Math.round(f)) / count * 2; return deep * Math.exp(-((d / wide) ** 2)); };

// Turns and moves a list of parts together
function placed(parts, at, tilt = 0, turn = 0) {
  const m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(tilt, turn, 0)).setPosition(...at);
  return parts.map((g) => g.applyMatrix4(m));
}

// Seats by the way they are made: how wide, how high the back, how far its sides come forward, the lines sewn across it
const SHAPES = {
  bucket: { wide: 0.5, high: 0.66, side: 0.075, lines: 7, rest: 'whole' },
  comfort: { wide: 0.52, high: 0.6, side: 0.045, lines: 5, rest: 'posts' },
  plain: { wide: 0.5, high: 0.6, side: 0.02, lines: 4, rest: 'posts' },
  round: { wide: 0.5, high: 0.5, side: 0.012, lines: 6, rest: 'none' }
};

// The back of a seat from its foot up, facing +z
function backRest({ hex, inner, thread, shell, skin, piping }, { wide: w, high: h, side, lines, rest }) {
  const middle = w * 0.58, parts = [
    pillow([w * 0.93, h, 0.075], [0, h / 2, -0.055], shell, { r: 0.034, k: 3, gloss: 0.3, narrow: 0.1 }),
    pillow([middle, h * 0.93, 0.1], [0, h * 0.5, 0.005], inner, { r: 0.032, k: 22, skin, gloss: 0.2, narrow: 0.06, dent: (u, v) => groove(v, lines, 0.011, 0.045) + 0.012 * u * u - 0.008 * (1 - v * v) })
  ];
  for (const s of [-1, 1]) {
    parts.push(limb([[s * w * 0.4, 0.03, 0.03], [s * w * 0.44, h * 0.28, 0.035 + side], [s * w * 0.43, h * 0.62, 0.03 + side * 0.9], [s * w * 0.32, h * 0.95, 0.012]], [[0.1, 0.13], [0.115, 0.13 + side * 0.4], [0.11, 0.12 + side * 0.3], [0.1, 0.09]], hex, { square: 2.6, steps: 7, skin: leather, gloss: 0.32, around: 20 }));
    parts.push(stitches([[s * middle * 0.51, 0.06, 0.058], [s * middle * 0.52, h * 0.5, 0.062 + side * 0.1], [s * middle * 0.47, h * 0.88, 0.052]], thread));
    if (piping) parts.push(limb([[s * w * 0.5, 0.05, 0.05 + side * 0.5], [s * w * 0.52, h * 0.45, 0.06 + side], [s * w * 0.4, h * 0.96, 0.03]], [[0.006, 0.006], [0.006, 0.006]], piping, { square: 2, steps: 8, around: 6, gloss: 0.4 }));
  }
  if (rest === 'whole') parts.push(pillow([w * 0.56, 0.2, 0.1], [0, h + 0.075, -0.006], hex, { r: 0.045, k: 10, skin: leather, gloss: 0.32, narrow: 0.14, dent: (u, v) => 0.012 * Math.exp(-(u * u + v * v) * 2.4) }), block([0.1, 0.02, 0.01], [0, h + 0.025, 0.046], 0x050607, { r: 0.008 }));
  if (rest === 'posts') {
    parts.push(pillow([0.27, 0.165, 0.1], [0, h + 0.125, 0.008], hex, { r: 0.042, k: 10, skin: leather, gloss: 0.3, dent: (u) => 0.008 * (1 - u * u) }));
    for (const s of [-1, 1]) parts.push(rod([s * 0.065, h - 0.02, -0.012], [s * 0.065, h + 0.09, 0], 0.0062, 0xb9c0c6, { gloss: 0.92 }), knob(0.013, 0.012, [s * 0.065, h + 0.002, -0.01], 0x15171a, { turn: [Math.PI / 2, 0] }));
  }
  return parts;
}

// The part one sits on, its top at 0, with its back edge at z = 0
function cushion({ hex, inner, thread, skin, shell }, { wide: w, side, lines }, deep = 0.5) {
  const middle = w * 0.58, flat = [-Math.PI / 2, 0], parts = [
    pillow([middle, deep, 0.13], [0, -0.065, deep / 2], inner, { r: 0.04, k: 20, skin, gloss: 0.2, turn: flat, dent: (u, v) => groove(v, Math.max(3, lines - 2), 0.009, 0.05) + 0.008 * Math.exp(-(u * u + v * v)) }),
    pillow([w * 0.96, deep * 0.94, 0.1], [0, -0.13, deep / 2 - 0.01], shell, { r: 0.03, k: 3, turn: flat, gloss: 0.3 })
  ];
  for (const s of [-1, 1]) parts.push(limb([[s * w * 0.41, -0.045, 0.02], [s * w * 0.43, -0.04 + side * 0.45, deep * 0.45], [s * w * 0.4, -0.055, deep * 0.97]], [[0.11, 0.12], [0.115, 0.12], [0.1, 0.09]], hex, { up: [0, 1, 0], square: 2.6, steps: 8, skin: leather, gloss: 0.32, around: 20 }), stitches([[s * middle * 0.51, 0.001, 0.06], [s * middle * 0.51, 0.001, deep * 0.5], [s * middle * 0.5, -0.004, deep * 0.9]], thread));
  return parts;
}

// at: the middle of the seat's back edge, as high as one sits
function seat(look, shape, [x, y, z], { tilt = -0.19, belt = 0, deep } = {}) {
  const parts = [...placed(cushion(look, shape, deep), [x, y, z], -0.07), ...placed(backRest(look, shape), [x, y - 0.03, z + 0.03], tilt)];
  parts.push(block([shape.wide * 0.86, 0.05, 0.42], [x, y - 0.21, z + 0.24], 0x101113), ...[-1, 1].map((s) => block([0.03, 0.03, 0.62], [x + s * shape.wide * 0.36, y - 0.25, z + 0.24], 0x6b7177, { gloss: 0.7, r: 0.006 })));
  if (belt) {
    // The buckle; the belt itself hangs at the doorpost
    parts.push(rod([x + belt * shape.wide * 0.5, y - 0.12, z + 0.04], [x + belt * shape.wide * 0.52, y + 0.03, z + 0.07], 0.008, 0x101113), block([0.028, 0.055, 0.02], [x + belt * shape.wide * 0.52, y + 0.05, z + 0.075], 0x15171a, { r: 0.006 }), block([0.018, 0.012, 0.012], [x + belt * shape.wide * 0.52, y + 0.076, z + 0.078], 0xc8201c, { r: 0.003 }));
  }
  return parts;
}

// A seat for two or three over the whole width, its middle at x
function bench(look, wide, places, [x, y, z], { tilt = -0.2, rests = true, high = 0.56 } = {}) {
  const one = { ...SHAPES.plain, wide: wide / places, high, rest: rests ? 'posts' : 'none' }, parts = [];
  for (let i = 0; i < places; i++) parts.push(...seat(look, one, [x + (i - (places - 1) / 2) * wide / places, y, z], { tilt }));
  return parts;
}

// Far from the driver, in the back of the bus
function simpleSeat(look, wide, [x, y, z], pole) {
  return [
    pillow([wide, 0.07, 0.42], [x, y - 0.035, z + 0.23], look.hex, { r: 0.025, k: 2, skin: fabric }), ...placed([pillow([wide, 0.62, 0.06], [0, 0.33, 0], look.hex, { r: 0.028, k: 3, skin: fabric }), pillow([wide * 0.98, 0.6, 0.02], [0, 0.32, -0.036], look.shell, { r: 0.01, k: 2 })], [x, y, z], -0.14),
    block([0.04, 0.36, 0.3], [x, y - 0.24, z + 0.22], 0x6b7177, { gloss: 0.6 }), rod([x - wide * 0.4, y + 0.64, z - 0.09], [x + wide * 0.4, y + 0.64, z - 0.09], 0.013, pole, { gloss: 0.6 })
  ];
}

export { SHAPES, bench, placed, seat, simpleSeat };
