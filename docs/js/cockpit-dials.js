import * as THREE from 'three/webgpu';
import { hoop, knob, piece } from './cockpit-parts.js';
import { print } from './cockpit-prints.js';
import { limb, line, pillow, stitches } from './cockpit-shapes.js';
import { SKIN } from './cockpit-skins.js';

const SIDE = 0.182, LOW = 0.05, SMALL = 0.046; // m beside and below the middle of the speedometer, and across half a small dial
const gaugeY = (s) => -s.sill - 0.012;
const sideAt = (s) => (s.wideGauge ? 0.205 : SIDE);

// Vehicles with their revs inside the speedometer have the temperature on the left instead
const INSIDE = new Set(['sports', 'supercar', 'monster', 'sedan']);
const revsOf = (kind) => (INSIDE.has(kind) ? null : kind === 'bus' ? { sheet: 'busRevs', scale: 1 / 3000 * 0.33 } : { sheet: kind === 'icecream' ? 'lightRevs' : 'revs', scale: 1 / 8000 });

// What stands around the speedometer, with a small dial on both sides
function gaugeHood(kind, s, t, { front }) {
  const w = s.gauge, h = s.gauge * (s.wideGauge ? 0.56 : 1), gy = gaugeY(s), z = front - 0.02, parts = [], soft = t.dash === SKIN.leather, side = sideAt(s), low = gy - LOW;
  const cover = { skin: t.dash, gloss: soft ? 0.32 : 0.22 };
  // One dark face for all, with the small dials sunk into it
  parts.push(pillow([side * 2 + SMALL * 2 + 0.05, SMALL * 2 + 0.036, 0.04], [0, low, z + 0.045], 0x090a0c, { r: 0.018, k: 6, gloss: 0.36 }));
  for (const [x, name] of [[side, revsOf(kind)?.sheet ?? 'heatDial'], [-side, kind === 'icecream' ? 'lightFuel' : 'fuel']]) parts.push(print(name, [SMALL * 2, SMALL * 2], [x, low, z + 0.0235], { round: true, glow: 0.55 }), hoop(SMALL + 0.002, 0.0036, [x, low, z + 0.022], s.metal, { gloss: 0.9 }), hoop(SMALL + 0.0085, 0.004, [x, low, z + 0.025], 0x0b0c0e, { gloss: 0.4 }));
  if (s.square) {
    parts.push(pillow([w + 0.034, h, 0.05], [0, gy, z + 0.045], 0x0a0b0d, { r: 0.02, k: 4 }));
    // A visor over it that arches a little
    const top = gy + h * 0.44 + 0.022, wide = w / 2 + 0.05;
    parts.push(limb(line(-wide, wide, 10).map((x) => [x, top - 0.02 * Math.abs(x / wide) ** 4, z + 0.055]), Array.from({ length: 11 }, () => [0.23, 0.022]), s.dash, { up: [0, 1, 0], square: 5, around: 24, ...cover }));
    if (soft) parts.push(stitches(line(-wide + 0.015, wide - 0.015, 10).map((x) => [x, top + 0.0118 - 0.02 * Math.abs(x / wide) ** 4, z - 0.035]), t.thread));
  } else if (s.wideGauge) {
    parts.push(pillow([w + 0.05, h + 0.055, 0.09], [0, gy, z + 0.058], s.dash, { r: 0.03, k: 6, ...cover }), limb([[-w / 2 - 0.03, gy + h / 2 + 0.022, z + 0.02], [0, gy + h / 2 + 0.034, z + 0.02], [w / 2 + 0.03, gy + h / 2 + 0.022, z + 0.02]], [[0.13, 0.014], [0.14, 0.016], [0.13, 0.014]], s.metal, { up: [0, 1, 0], steps: 6, gloss: 0.88 }));
  } else {
    const r = w / 2, arch = new THREE.Shape();
    arch.absarc(0, 0, r + 0.024, -0.5, Math.PI + 0.5);
    arch.absarc(0, 0, r + 0.004, Math.PI + 0.5, -0.5, true);
    parts.push(piece(new THREE.ExtrudeGeometry(arch, { depth: 0.13, steps: 5, bevelEnabled: true, bevelSize: 0.005, bevelThickness: 0.005, bevelSegments: 3, curveSegments: 40 }).translate(0, gy, z - 0.058), s.dash, cover), knob(r + 0.018, 0.05, [0, gy, z + 0.035], 0x0a0b0d));
    parts.push(hoop(r - 0.001, 0.003, [0, gy, z + 0.004], s.metal, { gloss: 0.9 }));
    if (soft) parts.push(stitches(line(-0.35, Math.PI + 0.35, 24).map((a) => [Math.cos(a) * (r + 0.0296), gy + Math.sin(a) * (r + 0.0296), z - 0.045]), t.thread));
  }
  return parts;
}

// The needle of the rev counter, which turns around its own middle
function revNeedle(kind) {
  const light = kind === 'icecream';
  return [limb([[0, -0.009, -0.0035], [0, SMALL * 0.78, -0.0035]], [[0.0042, 0.0016], [0.0014, 0.0012]], light ? 0xff5fa2 : 0xff4a2a, { glow: 1.1, around: 8 }), knob(SMALL * 0.13, 0.006, [0, 0, -0.004], light ? 0xc9ccd0 : 0x1b1d20, { gloss: 0.6 })];
}
const revPlace = (s, front) => [sideAt(s), gaugeY(s) - LOW, front - 0.02 + 0.0235];
const revTurn = (kind, rpm) => { const share = Math.min(1, rpm * revsOf(kind).scale); return (125 - 250 * share) * -Math.PI / 180; };

export { gaugeHood, gaugeY, revNeedle, revPlace, revTurn, revsOf };
