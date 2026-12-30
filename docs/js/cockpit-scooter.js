import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { ball, block, hoop, knob, pipe, rod } from './cockpit-parts.js';
import { mirrorPane, print } from './cockpit-prints.js';
import { shaded } from './cockpit-shade.js';
import { limb, line, pillow } from './cockpit-shapes.js';

// What the rider of the scooter sees close by, on top of the handlebar of scooter-model.js: metres from its pivot
const DARK = 0x15171a, STEEL = 0xd5d8db;

function handlebarParts() {
  const parts = [], prints = [], mirrors = [], up = Math.PI / 2, onBar = (g) => g.translate(0, 0.071, -0.0075);
  for (const side of [-1, 1]) {
    const x = (m) => side * m, first = parts.length;
    // Rings on the grips, a weight at their ends
    for (let i = 0; i < 9; i++) { const t = i / 8, at = [x(0.262 + t * 0.09), 0.013 - t * 0.003, -0.026 - t * 0.036]; parts.push(hoop(0.0205, 0.0022, at, 0x1c1e22, { turn: [0, side * (up + 0.38)] })); }
    parts.push(knob(0.019, 0.016, [x(0.368), 0.0095, -0.068], STEEL, { gloss: 0.9, turn: [0, side * (up + 0.38)] }));
    // The clamp of the lever with its switches, and a small tank for the brake
    parts.push(pillow([0.05, 0.046, 0.05], [x(0.205), 0.016, -0.004], DARK, { r: 0.014, k: 3, gloss: 0.4 }), pillow([0.034, 0.026, 0.04], [x(0.165), 0.046, 0.006], DARK, { r: 0.008, k: 3, gloss: 0.45 }), pillow([0.038, 0.006, 0.044], [x(0.165), 0.0605, 0.006], 0x2a2d32, { r: 0.0028, k: 2, gloss: 0.5 }));
    for (const [a, b] of [[-0.012, -0.013], [0.012, -0.013], [-0.012, 0.022], [0.012, 0.022]]) parts.push(knob(0.0026, 0.003, [x(0.165) + a, 0.0645, 0.0015 + b], STEEL, { gloss: 0.9, turn: [up, 0] }));
    [side > 0 ? [0xffb300, 0xe9edf0, 0xd3202a] : [0xd3202a, 0x2fae5a, 0xe9edf0]].flat().forEach((hex, i) => parts.push(pillow([0.012, 0.007, 0.01], [x(0.192 + i * 0.0145), 0.0375, -0.018], hex, { r: 0.003, k: 2, turn: [0.6, 0], gloss: 0.5 })));
    parts.push(rod([x(0.19), 0.022, 0.018], [x(0.19), 0.012, 0.032], 0.008, STEEL, { gloss: 0.85 }), knob(0.007, 0.008, [x(0.352), 0.006, 0.0], STEEL, { gloss: 0.9 }));
    // Cables that dive into the cowl
    parts.push(pipe([[x(0.175), 0.02, 0.028], [x(0.14), 0.05, 0.075], [x(0.08), 0.045, 0.09], [x(0.05), 0.0, 0.08]], 0.0038, 0x0c0d0f, { gloss: 0.4 }), pipe([[x(0.165), 0.044, 0.026], [x(0.13), 0.075, 0.08], [x(0.07), 0.06, 0.1], [x(0.035), 0.0, 0.09]], 0.0032, 0x0c0d0f, { gloss: 0.4 }));
    mirrors.push(mirrorPane([0.088, 0.048], [x(0.31), 0.205, -0.0245], 0, [0, 0], -side, true));
    parts.push(ball(0.0085, [x(0.2), 0.024, 0], STEEL, { gloss: 0.9 }));
    parts.slice(first).forEach(onBar);
  }
  mirrors.forEach(onBar);
  // Key with a tag, lamps below the dial, and a phone with the way on a clip
  parts.push(hoop(0.0125, 0.003, [0.052, 0.046, -0.058], STEEL, { gloss: 0.9, turn: [0.9, 0] }), knob(0.011, 0.006, [0.052, 0.046, -0.056], DARK, { turn: [0.9, 0] }), pillow([0.02, 0.026, 0.004], [0.052, 0.062, -0.074], 0x17191d, { r: 0.0018, k: 2, turn: [0.9, 0.4] }), pillow([0.018, 0.034, 0.004], [0.06, 0.02, -0.084], 0x128a43, { r: 0.0018, k: 2, turn: [0.3, 0.3], gloss: 0.5 }));
  for (const [i, hex] of [0x3cff6a, 0x59c1ff, 0xffb300].entries()) parts.push(ball(0.0045, [(1 - i) * 0.017, 0.053, -0.072], hex, { glow: 1.2, gloss: 0.8 }));
  parts.push(limb([[-0.12, 0.02, 0.0], [-0.125, 0.07, -0.004], [-0.128, 0.1, 0.0]], [[0.016, 0.016], [0.014, 0.014], [0.03, 0.012]], DARK, { steps: 4 }), pillow([0.076, 0.15, 0.011], [-0.128, 0.118, -0.006], 0x0a0b0d, { r: 0.005, k: 2, gloss: 0.75, turn: [0.7, 0] }));
  prints.push(print('phone', [0.0695, 0.139], [-0.128, 0.1219, -0.0107], { glow: 0.7, turn: [0.7, 0] }));
  for (const h of line(-1, 1, 1)) parts.push(block([0.084, 0.01, 0.016], [-0.128, 0.118 + h * 0.042, -0.006 + h * 0.0355], DARK, { r: 0.004, turn: [0.7, 0] }));
  return { solid: shaded(parts), print: mergeGeometries(prints), mirror: mergeGeometries(mirrors) };
}

export { handlebarParts };
