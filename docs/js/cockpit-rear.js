import * as THREE from 'three/webgpu';
import { ball, block, knob, piece, rod } from './cockpit-parts.js';
import { print } from './cockpit-prints.js';
import { bench, simpleSeat } from './cockpit-seats.js';
import { acrossCar, alongSide, limb, line, pillow } from './cockpit-shapes.js';
import { SKIN } from './cockpit-skins.js';

const { carpet, lining, leather, plastic, fabric } = SKIN;

// Two rows of doors: a bench, the sides next to it, and the back window
function family(s, t, { L, R, M, y, up, floor, seatY }) {
  const end = t.long ? -2.05 : -1.55, mid = (L + R) / 2, wide = L - R, look = { thread: t.thread, ...t.seat }, parts = [];
  parts.push(...bench(look, wide - 0.16, 3, [mid, seatY + 0.02, end + (t.long ? 0.75 : 0.42)], { tilt: -0.24, high: 0.52 }));
  for (const [x, side] of [[L, 1], [R, -1]]) {
    const from = end + 0.02, along = (profile, hex, look) => alongSide(profile.map(([q, h]) => [q, y + h]), x, side, from, -0.64, hex, { steps: 12, ...look });
    parts.push(along([[-0.07, -0.03], [-0.02, -0.006], [0.03, -0.018], [0.045, -0.05], [0.036, -0.1]], s.dash, { skin: t.dash, gloss: 0.24 }), along([[0.036, -0.1], [0.028, -0.12], [0.034, -0.3]], t.seat.inner, { skin: t.seat.skin, gloss: 0.2 }), along([[0.034, -0.3], [0.06, -0.32], [0.05, -0.6], [0.02, floor - y]], s.lower, {}));
    // The last pillars
    const low = [x - side * 0.02, y - 0.02, end], high = [x - side * 0.1, up, t.long ? end + 0.12 : end + 0.5];
    parts.push(limb([low, low.map((v, i) => (v + high[i]) / 2 + (i === 1 ? 0.03 : 0)), high], [[t.long ? 0.12 : 0.2, 0.05], [0.13, 0.05], [0.12, 0.05]], t.roof, { up: [side, 0, 0], steps: 5, skin: lining, gloss: 0.1 }));
  }
  const top = t.long ? end + 0.12 : end + 0.5;
  parts.push(limb([[R + 0.08, up - 0.005, top], [L - 0.08, up - 0.005, top]], [[0.05, 0.08], [0.05, 0.08]], t.roof, { up: [0, 0, 1], skin: lining }));
  if (t.long) parts.push(pillow([wide - 0.02, y - floor, 0.06], [mid, (y + floor) / 2 - 0.02, end], s.lower, { r: 0.02, k: 4, gloss: 0.24 }));
  else parts.push(acrossCar([[end + 0.36, y - 0.06], [end + 0.3, y - 0.045], [end - 0.12, y - 0.03], [end - 0.16, y - 0.05]], R + 0.02, L - 0.02, s.lower, { skin: carpet, gloss: 0, steps: 16 }));
  if (t.partition) {
    // Between the driver and who sits in the back: a frame with bars, or a clear pane
    const z = -0.66, bar = 0x24272b;
    parts.push(pillow([wide - 0.2, 0.62, 0.05], [mid, y - 0.42, z], s.lower, { r: 0.02, k: 4, gloss: 0.3 }), limb([[R + 0.12, y - 0.1, z], [R + 0.17, up - 0.06, z], [L - 0.17, up - 0.06, z], [L - 0.12, y - 0.1, z]], [[0.03, 0.03], [0.03, 0.03], [0.03, 0.03], [0.03, 0.03]], bar, { up: [0, 0, 1], steps: 12, square: 5, gloss: 0.5 }), rod([mid, y - 0.1, z], [mid, up - 0.06, z], 0.012, bar, { gloss: 0.5 }));
  }
  // The lid of the boot, in the car's own colour
  const lid = t.long ? null : pillow([wide * 1.12, 0.16, 0.62], [mid, y - 0.12, end - 0.44], 0xffffff, { r: 0.05, k: 4, gloss: 0.8 });
  return { parts, rear: top, lid };
}

// Nobody in the back: a wall behind the seats with a window over it
function wall(s, t, { L, R, M, y, up, floor }) {
  const mid = (L + R) / 2, wide = L - R, z = -0.68, sporty = t.seat.shape === 'bucket', parts = [
    pillow([wide - 0.04, y + 0.03 - floor, 0.06], [mid, (y + 0.03 + floor) / 2, z], s.lower, { r: 0.022, k: 10, skin: sporty ? carpet : leather, gloss: sporty ? 0 : 0.25, dent: (u, v) => (sporty ? 0 : 0.008 * Math.exp(-((((Math.abs(u) * 6) % 1 - 0.5) / 0.08) ** 2))) }),
    limb([[R + 0.06, up - 0.02, z + 0.01], [L - 0.06, up - 0.02, z + 0.01]], [[0.06, 0.08], [0.06, 0.08]], t.roof, { up: [0, 0, 1], skin: lining }),
    limb([[R + 0.03, y + 0.04, z], [L - 0.03, y + 0.04, z]], [[0.05, 0.05], [0.05, 0.05]], s.dash, { up: [0, 0, 1], skin: t.dash, gloss: 0.3 })
  ];
  for (const [x, side] of [[L, 1], [R, -1]]) parts.push(limb([[x - side * 0.04, y, z], [x - side * 0.11, up, z + 0.02]], [[sporty ? 0.24 : 0.12, 0.05], [sporty ? 0.2 : 0.1, 0.05]], t.roof, { up: [0, 0, 1], skin: lining, gloss: 0.1 }));
  // Bars behind the head rests of a fast one
  if (sporty) for (const x of [0, 2 * M]) parts.push(limb([[x - 0.17, y - 0.04, z + 0.05], [x - 0.15, y + 0.2, z + 0.05], [x + 0.15, y + 0.2, z + 0.05], [x + 0.17, y - 0.04, z + 0.05]], Array.from({ length: 4 }, () => [0.036, 0.036]), t.seat.piping, { up: [0, 0, 1], square: 2, steps: 10, gloss: 0.62 }));
  return { parts, rear: z, lid: null };
}

// A closed wall of metal, with a small window and hooks, or the freezers of the ice cream van
function bulkhead(s, t, { L, R, M, y, up, floor }) {
  const mid = (L + R) / 2, wide = L - R, z = -0.66, sweet = s.trim === 0x8fd9c8, sheet = sweet ? 0xfff0e4 : 0x8d9297, parts = [pillow([wide, up + 0.08 - floor, 0.05], [mid, (up + floor) / 2 + 0.02, z], sheet, { r: 0.012, k: 4, gloss: 0.4 })];
  for (const x of line(R + 0.12, L - 0.12, 6)) parts.push(limb([[x, floor + 0.1, z + 0.028], [x, up - 0.02, z + 0.028]], [[0.05, 0.012], [0.05, 0.012]], sheet, { up: [0, 0, 1], gloss: 0.4, around: 10 }));
  if (sweet) {
    parts.push(pillow([0.5, 0.25, 0.02], [M, 0.12, z + 0.045], 0xff8fc0, { r: 0.01, k: 2, gloss: 0.5 }), print('icecream', [0.46, 0.23], [M, 0.12, z + 0.058], { turn: [0, Math.PI], glow: 0.35 }));
    for (const [i, hex] of [0xff8fc0, 0x8fd9c8, 0xffd76a, 0x8a5a3a].entries()) parts.push(piece(new THREE.CylinderGeometry(0.055, 0.055, 0.16, 24).translate(M - 0.24 + i * 0.16, -0.14, z + 0.1), 0xdfe5ea, { gloss: 0.85, skin: SKIN.brushed }), ball(0.053, [M - 0.24 + i * 0.16, -0.06, z + 0.1], hex, { scale: [1, 0.5, 1], gloss: 0.4 }));
    parts.push(block([0.72, 0.018, 0.16], [M, -0.225, z + 0.1], 0xffffff, { gloss: 0.6 }));
  } else {
    parts.push(pillow([0.44, 0.3, 0.02], [M, 0.1, z + 0.03], 0x101215, { r: 0.012, k: 2 }), pillow([0.4, 0.26, 0.01], [M, 0.1, z + 0.041], 0x1c2329, { r: 0.004, k: 2, gloss: 0.95 }));
    for (const x of [M - 0.42, M + 0.36]) parts.push(knob(0.012, 0.03, [x, 0.22, z + 0.05], 0xb9c0c6, { gloss: 0.85 }));
    parts.push(pillow([0.32, 0.5, 0.06], [M - 0.42, -0.05, z + 0.085], 0xe2671c, { r: 0.028, k: 6, skin: fabric, dent: (u) => 0.012 * Math.cos(u * 9) }), block([0.05, 0.46, 0.006], [M - 0.5, -0.05, z + 0.117], 0xdfe6c8, { gloss: 0.5 }), block([0.05, 0.46, 0.006], [M - 0.34, -0.05, z + 0.117], 0xdfe6c8, { gloss: 0.5 }));
  }
  return { parts, rear: z, lid: null };
}

// The whole length of the bus
function saloon(s, t, { L, R, y, floor }) {
  const end = -9.6, top = 0.66, mid = (L + R) / 2, pole = 0xf2c21a, look = { hex: 0x274a86, shell: 0x9aa3ab }, parts = [
    pillow([L - R, 0.06, 0.08], [mid, top + 0.02, -0.6], 0xcfd3d7, { r: 0.02, k: 2 }), pillow([L - R, top - floor + 0.1, 0.08], [mid, (top + floor) / 2, end], 0x8a939b, { r: 0.02, k: 4 }),
    // A half wall behind the driver
    pillow([0.95, 0.95, 0.05], [L - 0.45, floor + 0.48, -0.95], 0x3a4047, { r: 0.02, k: 4, gloss: 0.3 }), rod([L - 0.92, floor, -0.95], [L - 0.92, top, -0.95], 0.019, pole, { gloss: 0.6 })
  ];
  const ceiling = acrossCar([[end, top], [-0.6, top]], R, L, 0xc3c8cc, { skin: plastic, gloss: 0.3, steps: 8 });
  parts.push(ceiling);
  for (const x of [L - 0.45, R + 0.45]) parts.push(pillow([0.2, 8.8, 0.03], [x, top - 0.012, (end - 0.7) / 2], 0xf4f7fa, { r: 0.012, k: 2, turn: [Math.PI / 2, 0], glow: 0.9 }), rod([x > mid ? x - 0.24 : x + 0.24, top - 0.17, end], [x > mid ? x - 0.24 : x + 0.24, top - 0.17, -0.9], 0.016, pole, { gloss: 0.6 }));
  for (const [x, side] of [[L, 1], [R, -1]]) {
    parts.push(alongSide([[0, y + 0.02], [0.02, y], [0.02, -0.7], [0.05, floor]], x, side, end, -0.64, 0x7d868e, { gloss: 0.3, steps: 12 }), alongSide([[0.02, top], [0.05, top - 0.02], [0.02, 0.36], [0, 0.35]], x, side, end, -0.64, 0xd9dcdf, { gloss: 0.3, steps: 12 }));
    for (let i = 0; i < 7; i++) parts.push(block([0.05, 0.72, 0.09], [x, 0.01, -1.6 - i * 1.32], 0x1b1e22));
    for (let i = 0; i < 6; i++) parts.push(pillow([1.1, 0.2, 0.01], [x - side * 0.045, 0.5, -1.7 - i * 1.3], [0x2f6bff, 0xff7a1a, 0x2fae5a, 0xd3202a, 0xffc83d, 0x7a4a9a][(i + (side > 0 ? 0 : 3)) % 6], { r: 0.004, k: 2, turn: [0, side * Math.PI / 2], gloss: 0.4 }));
  }
  for (let i = 0; i < 8; i++) for (const x of [L - 0.27, L - 0.74, R + 0.27, R + 0.74]) {
    if (x < mid && (i === 0 || i === 4)) continue; // The doors
    parts.push(...simpleSeat(look, 0.44, [x, floor + 0.46, -2.05 - i * 0.92], pole));
  }
  for (let i = 0; i < 5; i++) for (const x of [L - 0.98, R + 0.98]) parts.push(rod([x, floor, -2 - i * 1.84], [x, top, -2 - i * 1.84], 0.0165, pole, { gloss: 0.6 }));
  // The ceiling is seen from below, as the floor from above
  const floorPart = acrossCar([[-0.6, floor + 0.001], [end, floor + 0.001]], R, L, 0x2b2f34, { skin: carpet, gloss: 0.1, steps: 8 });
  return { parts: [...parts, floorPart], rear: -0.6, lid: null };
}

const KINDS = { seats: family, wall, bulkhead, bus: saloon };
const rearParts = (s, t, m) => KINDS[t.rear](s, t, m);

export { rearParts };
