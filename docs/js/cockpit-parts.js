import * as THREE from 'three/webgpu';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

// Parts of a dashboard, as pieces with a colour, a gloss (0 dull .. 1 polished) and a glow at night
const tint = new THREE.Color(), UP = new THREE.Vector3(0, 1, 0);

function piece(geometry, hex, { gloss = 0.3, glow = 0, skin = 0 } = {}) {
  geometry.deleteAttribute('uv');
  const g = geometry.index ? geometry : mergeVertices(geometry, 1e-5), { count } = g.attributes.position, color = new Float32Array(count * 3), finish = new Float32Array(count * 3);
  tint.set(hex);
  for (let i = 0; i < color.length; i += 3) {
    tint.toArray(color, i);
    finish.set([gloss, glow, skin], i);
  }
  g.setAttribute('color', new THREE.BufferAttribute(color, 3));
  g.setAttribute('finish', new THREE.BufferAttribute(finish, 3));
  g.clearGroups();
  return g;
}

const place = (g, [x, y, z], [rx = 0, ry = 0, rz = 0] = []) => g.rotateZ(rz).rotateX(rx).rotateY(ry).translate(x, y, z);
const block = ([w, h, d], at, hex, { r = 0.012, turn, ...look } = {}) => piece(place(new RoundedBoxGeometry(w, h, d, Math.min(w, h, d) < 0.007 ? 1 : 2, Math.min(r, w / 2.1, h / 2.1, d / 2.1)), at, turn), hex, look);
const ball = (r, at, hex, { scale = [1, 1, 1], ...look } = {}) => piece(new THREE.SphereGeometry(r, 18, 12).scale(...scale).translate(...at), hex, look);
const knob = (r, long, at, hex, { turn, ...look } = {}) => piece(place(new THREE.CylinderGeometry(r * 0.92, r, long, 20).rotateX(-Math.PI / 2), at, turn), hex, look);
const hoop = (r, tube, at, hex, { turn, arc = Math.PI * 2, ...look } = {}) => piece(place(new THREE.TorusGeometry(r, tube, 10, 40, arc), at, turn), hex, look);

function rod(a, b, r, hex, look) {
  const from = new THREE.Vector3(...a), way = new THREE.Vector3(...b).sub(from), long = way.length();
  return piece(new THREE.CylinderGeometry(r, r, long, 10).translate(0, long / 2, 0).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, way.divideScalar(long))).translate(...a), hex, look);
}

const pipe = (points, r, hex, look) => piece(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p))), points.length * 8, r, 10), hex, look);

// A profile of [z, y] seen from the side, pulled across the car from x0 to x1
function across(points, x0, x1, hex, look, bevel = 0.012) {
  const shape = new THREE.Shape();
  shape.moveTo(...points[0]);
  for (const p of points.slice(1)) shape.lineTo(...p);
  const g = new THREE.ExtrudeGeometry(shape, { depth: x1 - x0 - bevel * 2, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2 });
  // Shape x becomes z and the depth goes along x, which mirrors it, so every triangle is turned around
  const out = piece(g.rotateY(Math.PI / 2).scale(1, 1, -1).translate(x0 + bevel, 0, 0), hex, look);
  const { array } = out.index;
  for (let i = 0; i < array.length; i += 3) [array[i + 1], array[i + 2]] = [array[i + 2], array[i + 1]];
  return out;
}

// Lettering or pictures on a small plate would need a texture; these dials are drawn with shapes
function smallDial(at, r, angle, { face = 0x0c0e11, ink = 0xe9edf0, needle = 0xff4a2a, rim = 0x565c63, turn = [0.12, Math.PI] } = {}) {
  const parts = [], add = (g, hex, look) => parts.push(piece(place(g, at, turn), hex, look));
  add(new THREE.CylinderGeometry(r * 1.08, r * 1.08, 0.012, 28).rotateX(Math.PI / 2), rim, { gloss: 0.8 });
  add(new THREE.CylinderGeometry(r, r, 0.014, 28).rotateX(Math.PI / 2), face, { gloss: 0.4 });
  for (let i = 0; i < 7; i++) add(new THREE.BoxGeometry(r * 0.05, r * 0.2, 0.001).translate(0, r * 0.82, 0.0078).rotateZ(2 - i * 0.667), ink, { glow: 0.5 });
  add(new THREE.BoxGeometry(r * 0.07, r * 0.78, 0.002).translate(0, r * 0.36, 0.0095).rotateZ(angle), needle, { glow: 0.8 });
  add(new THREE.CylinderGeometry(r * 0.12, r * 0.12, 0.012, 12).rotateX(Math.PI / 2).translate(0, 0, 0.006), 0x1b1d20);
  return parts;
}

function vent([x, y, z], w, h, hex, { slats = 5, round = false, trim = 0x7c838a } = {}) {
  if (round) return [hoop(h / 2, 0.006, [x, y, z], trim, { gloss: 0.85 }), knob(h / 2, 0.02, [x, y, z + 0.012], 0x070809), ...[-1, 0, 1].map((i) => block([h * 0.85 * (i ? 0.8 : 1), 0.005, 0.014], [x, y + i * h * 0.24, z - 0.002], hex))];
  return [block([w + 0.014, h + 0.014, 0.012], [x, y, z + 0.006], trim, { gloss: 0.75 }), block([w, h, 0.014], [x, y, z + 0.004], 0x070809), ...Array.from({ length: slats }, (_, i) => block([w - 0.008, 0.004, 0.012], [x, y - h / 2 + (i + 0.5) * h / slats, z - 0.004], hex, { turn: [0.5, 0] }))];
}

function radio([x, y, z], { back = 0x101215, screen = 0x2f8f6a, w = 0.2 } = {}) {
  const parts = [block([w, 0.07, 0.02], [x, y, z], back, { gloss: 0.6 }), block([w * 0.5, 0.024, 0.006], [x, y + 0.012, z - 0.01], screen, { glow: 1.2, gloss: 0.7 })];
  for (const s of [-1, 1]) parts.push(knob(0.013, 0.02, [x + s * w * 0.38, y, z - 0.016], 0x8c9298, { gloss: 0.8 }));
  for (let i = 0; i < 5; i++) parts.push(block([w * 0.09, 0.011, 0.008], [x + (i - 2) * w * 0.115, y - 0.02, z - 0.012], 0x2a2e33, { r: 0.002 }));
  return parts;
}

function switches([x, y, z], count, colors, step = 0.032) {
  return Array.from({ length: count }, (_, i) => [
    block([step * 0.75, 0.034, 0.008], [x - i * step, y, z], 0x15181b, { r: 0.003 }),
    block([step * 0.5, 0.02, 0.012], [x - i * step, y, z - 0.006], colors[i % colors.length], { r: 0.003, glow: 0.9, turn: [i % 2 ? 0.25 : -0.25, 0] })
  ]).flat();
}

export { across, ball, block, hoop, knob, piece, pipe, place, radio, rod, smallDial, switches, vent };
