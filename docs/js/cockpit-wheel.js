import * as THREE from 'three/webgpu';
import { ball, block, hoop, knob, piece, rod } from './cockpit-parts.js';
import { print } from './cockpit-prints.js';
import { limb, pillow, stitches, sweep, line } from './cockpit-shapes.js';
import { SKIN } from './cockpit-skins.js';

const { leather, brushed, carbon } = SKIN, TURN = Math.PI * 2;
const SPOKES = { three: [0.06, Math.PI - 0.06, -Math.PI / 2], sport: [0.1, Math.PI - 0.1, -Math.PI / 2], two: [-0.15, Math.PI + 0.15], four: [0.16, Math.PI - 0.16, -1.05, Math.PI + 1.05], bus: [0, Math.PI, -1.1, -Math.PI + 1.1] };

// The rim: thicker where the thumbs rest, flat at the bottom on a sports wheel
function rim({ r, tube, flat, thin }, from, to, hex, look) {
  const at = (a) => [Math.cos(a) * r, Math.max(Math.sin(a) * r, flat ? -r * 0.8 : -9)];
  const thumb = (a) => (thin ? 0 : 0.0035 * (Math.exp(-(((a - 0.62) / 0.2) ** 2)) + Math.exp(-(((a - Math.PI + 0.62) / 0.2) ** 2))));
  return sweep(line(0, TURN, 14).map((t) => [Math.cos(t), Math.sin(t)]), line(from, to, Math.max(6, Math.round((to - from) * 14))), ([p, q], a) => {
    const [x, y] = at(a), long = Math.hypot(x, y), t = tube + thumb(a > Math.PI ? a - TURN : a);
    return [x + x / long * p * t, y + y / long * p * t, q * t * 1.12];
  }, hex, { sharp: 9, ...look });
}

// The rim, spokes and hub around the origin, facing the driver (-z)
function steeringWheel({ r = 0.19, tube = 0.0155, style = 'three', hex = 0x17181b, hub = 0x1d1f23, metal = 0x9aa1a8, stitch, badge = 0xffc83d, bolt = false, mark, keys = true, skin = leather }) {
  const flat = style === 'sport', thin = tube < 0.014, frame = { r, tube, flat, thin }, parts = [], thread = stitch ?? 0x4a4d52, plain = thin ? 0 : skin;
  parts.push(rim(frame, 0, TURN, hex, { gloss: thin ? 0.7 : 0.32, skin: plain }));
  if (mark) parts.push(rim({ ...frame, tube: tube + 0.0008 }, Math.PI / 2 - 0.07, Math.PI / 2 + 0.07, mark, { gloss: 0.3, skin: leather }));
  if (!thin) {
    // Sewn along the inside, with rings where one leather meets the other
    const inner = (a) => [Math.cos(a) * (r - tube * 0.86), Math.max(Math.sin(a) * r, flat ? -r * 0.8 : -9) * (1 - tube * 0.86 / r), -tube * 0.66];
    parts.push(stitches(line(0, TURN, 60).slice(0, -1).map(inner), thread, { step: 0.0095, r: 0.0012, closed: true }));
    for (const a of [0.42, Math.PI - 0.42, -0.42, Math.PI + 0.42]) {
      const x = Math.cos(a) * r, y = Math.sin(a) * r;
      if (!flat || y > -r * 0.7) parts.push(piece(new THREE.TorusGeometry(tube * 1.05, 0.0011, 5, 20).rotateY(Math.PI / 2).rotateZ(a + Math.PI / 2).translate(x, y, 0), 0x08090a));
    }
  }
  const retro = style === 'two', big = style === 'four' || style === 'three' ? 0.066 : style === 'bus' ? 0.062 : 0.05;
  for (const a of SPOKES[style]) {
    const c = Math.cos(a), s = Math.sin(a), out = flat && s < -0.7 ? 0.8 : 1, down = Math.abs(s) > 0.5, wide = retro ? 0.016 : style === 'bus' ? 0.03 : down ? 0.03 : 0.042;
    const from = [c * big * 0.55, s * big * 0.55, 0.026], to = [c * r * 0.985 * out, s * r * 0.985 * out, 0.003], half = from.map((v, i) => v + (to[i] - v) * 0.5);
    parts.push(limb([from, half, to], [[wide * 1.25, 0.013], [wide, 0.012], [wide * 1.05, 0.013]], style === 'three' || style === 'four' ? hub : metal, { gloss: style === 'three' || style === 'four' ? 0.35 : 0.78, skin: retro ? 0 : style === 'three' || style === 'four' ? 0 : brushed, steps: 4 }));
    if (retro || style === 'bus') continue;
    if (down) {
      // Open in the middle, with a bright edge
      parts.push(limb([half.map((v, i) => v + (from[i] - v) * 0.35 - (i === 2 ? 0.0066 : 0)), half.map((v, i) => v + (to[i] - v) * 0.6 - (i === 2 ? 0.0066 : 0))], [[wide * 0.42, 0.002], [wide * 0.42, 0.002]], 0x050607));
      continue;
    }
    parts.push(limb([from, half, to].map(([x, y, z]) => [x, y - wide * 0.56, z - 0.003]), [[0.004, 0.012], [0.004, 0.012]], metal, { gloss: 0.88 }));
    if (keys) {
      const at = [c * (big + (r - big) * 0.44), s * (big + (r - big) * 0.44), 0.004];
      parts.push(pillow([0.052, 0.036, 0.012], [at[0], at[1], at[2] + 0.003], 0x101216, { r: 0.006, k: 2, gloss: 0.55 }), print('wheelKeys', [0.044, 0.029], [at[0], at[1], at[2] - 0.0038], { glow: 0.25 }));
    }
    if (flat) parts.push(limb([[c * r * 0.5, s * r * 0.5 + 0.012, 0.045], [c * r * 0.8, s * r * 0.8 + 0.034, 0.04], [c * r * 0.93, s * r * 0.9 + 0.075, 0.036]], [[0.026, 0.004], [0.034, 0.004], [0.018, 0.003]], metal, { gloss: 0.8, skin: carbon, steps: 5 }));
  }
  // The pad in the middle, with a sewn edge
  const w = retro ? big * 1.5 : big * 2.1, h = flat ? big * 1.75 : retro ? big * 1.5 : big * 1.75, face = (y) => 0.021 - 0.5 * 0.046 + 0.0008 + 0.004 * (Math.abs(y) / h) ** 2;
  if (retro || style === 'bus') {
    parts.push(ball(big * 0.86, [0, 0, 0.022], hub, { scale: [1, 1, 0.4], gloss: 0.5 }), hoop(big * 0.74, 0.0035, [0, 0, 0.006], metal, { gloss: 0.92 }));
    if (retro) parts.push(hoop(r * 0.56, 0.0042, [0, 0, 0.012], metal, { gloss: 0.94, arc: Math.PI, turn: [0, 0, Math.PI] }));
  } else {
    parts.push(pillow([w, h, 0.046], [0, 0, 0.021], hub, { r: 0.02, k: 6, gloss: 0.3, skin: leather, turn: [0, Math.PI], narrow: flat ? 0.12 : -0.08 }));
    const edge = line(0, TURN, 28).slice(0, -1).map((a) => { const q = (v) => Math.sign(v) * Math.abs(v) ** 0.6; return [q(Math.cos(a)) * w * 0.36, q(Math.sin(a)) * h * 0.36, face(q(Math.sin(a)) * h * 0.36) - 0.0012]; });
    parts.push(stitches(edge, thread, { step: 0.008, r: 0.0009, closed: true }));
    if (!bolt) parts.push(hoop(0.0195, 0.0014, [0, 0, -0.003], metal, { gloss: 0.92 }));
  }
  if (!bolt) return parts;
  const sign = new THREE.Shape([[2.2, 10.2], [-7.4, -1.4], [-1.4, -1.4], [-3.2, -10.2], [7.4, 2.4], [0.8, 2.4]].map(([x, y]) => new THREE.Vector2(-x * 0.0022, y * 0.0022)));
  parts.push(piece(new THREE.ExtrudeGeometry(sign, { depth: 0.004, bevelEnabled: false }).translate(0, 0, -0.006), badge, { gloss: 0.7 }));
  return parts;
}

// The column behind it, with a stalk on both sides
function column(s, y, front) {
  const dark = 0x141518, low = s.tall ? 0.06 : 0, at = (x, dy, z) => [x, y - 0.075 - low + dy, z], parts = [
    limb([at(0, -0.11, front + 0.16), at(0, -0.03, 0.6), at(0, 0.004, 0.53)], [[0.12, 0.1], [0.1, 0.085], [0.085, 0.078]], s.lower, { up: [0, 1, 0], steps: 5, gloss: 0.25 }),
    knob(0.013, 0.012, at(-0.05, -0.05, 0.6), 0x8d949b, { gloss: 0.9, turn: [0, 1.2] })
  ];
  for (const side of [-1, 1]) {
    const end = at(side * 0.185, 0.035, 0.575);
    parts.push(limb([at(side * 0.03, 0.005, 0.585), at(side * 0.11, 0.022, 0.578), end], [[0.013, 0.013], [0.012, 0.012], [0.019, 0.015]], dark, { steps: 4, gloss: 0.4 }),
      limb([end, at(side * 0.198, 0.0385, 0.5745)], [[0.0195, 0.0155], [0.017, 0.0135]], s.metal, { gloss: 0.75 }));
    for (const k of [0, 1, 2]) parts.push(block([0.0014, 0.008, 0.001], at(side * (0.14 + k * 0.012), 0.029 + k * 0.0025, 0.567), 0xdfe5ea, { glow: 0.2, r: 0.0004 }));
  }
  return parts;
}

export { column, steeringWheel };
