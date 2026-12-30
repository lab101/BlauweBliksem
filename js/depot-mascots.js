import * as THREE from 'three/webgpu';
import { LAMP, box, part } from './fleet-shapes.js';

// What stands on the roof of each firm, about 4 m tall, on y = 0 and facing +z
const INK = 0x1c1d20;

// A bent tube that gets thinner at both ends. points: [x, y, z, radius]
function limb(points, tint, sides = 14, steps = 26, lamp = LAMP.none) {
  const curve = new THREE.CatmullRomCurve3(points.map(([x, y, z]) => new THREE.Vector3(x, y, z)));
  const shape = new THREE.TubeGeometry(curve, steps, 1, sides, false), at = shape.attributes.position, middle = new THREE.Vector3(), one = new THREE.Vector3();
  for (let i = 0; i <= steps; i++) {
    const t = i / steps, k = t * (points.length - 1), a = Math.min(points.length - 2, Math.floor(k)), r = points[a][3] + (points[a + 1][3] - points[a][3]) * (k - a);
    curve.getPointAt(t, middle);
    for (let j = 0; j <= sides; j++) {
      const n = i * (sides + 1) + j;
      one.fromBufferAttribute(at, n).sub(middle).multiplyScalar(r).add(middle);
      at.setXYZ(n, one.x, one.y, one.z);
    }
  }
  shape.computeVertexNormals();
  return part(shape, tint, lamp);
}
const ball = (x, y, z, r, tint, lamp, flat = 1) => part(new THREE.SphereGeometry(r, 20, 14).scale(1, flat, 1).translate(x, y, z), tint, lamp);
const can = (x, y, z, r0, r1, h, tint, lamp, sides = 28) => part(new THREE.CylinderGeometry(r0, r1, h, sides).translate(x, y, z), tint, lamp);

function bananas() {
  const parts = [can(0, 4.35, 0, 0.2, 0.26, 0.6, 0x5c3f14)];
  for (let i = 0; i < 5; i++) {
    const a = (i - 2) * 0.42, sx = Math.sin(a), out = 0.55 - Math.abs(i - 2) * 0.12;
    parts.push(limb([[sx * 0.12, 4.2, 0, 0.12], [sx * 1.3, 3.6, out * 0.7, 0.36], [sx * 2.2, 2.3, out * 1.5, 0.46], [sx * 2.4, 1.0, out * 1.5, 0.34], [sx * 2.15, 0.35, out, 0.1]], i % 2 ? 0xffd62e : 0xf5c21b));
    parts.push(ball(sx * 2.15, 0.36, out, 0.12, 0x4a3312));
  }
  return parts;
}

function pianos() {
  const top = new THREE.Shape();
  top.moveTo(-1.5, 1.1);
  top.lineTo(1.5, 1.1);
  top.lineTo(1.5, 0.2);
  top.bezierCurveTo(1.5, -0.7, 0.5, -0.5, 0.35, -1.3);
  top.bezierCurveTo(0.2, -2.0, -1.5, -2.1, -1.5, -0.9);
  top.closePath();
  const plate = (h, y) => new THREE.ExtrudeGeometry(top, { depth: h, bevelSize: 0.04, bevelThickness: 0.04, bevelSegments: 2, curveSegments: 18 }).rotateX(-Math.PI / 2).scale(1, 1, -1).translate(0, y, 0);
  const flip = (geometry) => { const flat = geometry.toNonIndexed(), at = flat.attributes.position; for (let i = 0; i < at.count; i += 3) { const a = [at.getX(i), at.getY(i), at.getZ(i)]; at.setXYZ(i, at.getX(i + 2), at.getY(i + 2), at.getZ(i + 2)); at.setXYZ(i + 2, ...a); } flat.computeVertexNormals(); return flat; };
  const parts = [part(flip(plate(0.55, 1.6)), INK, LAMP.gloss), part(flip(plate(0.07, 0)).rotateZ(0.7).translate(-0.32, 3.18, 0), INK, LAMP.gloss)];
  parts.push(box(0, 1.93, 1.42, 2.7, 0.12, 0.5, 0xf6f1e4, LAMP.gloss), box(0, 1.75, 1.45, 2.96, 0.24, 0.62, INK, LAMP.gloss));
  for (let i = 0; i < 18; i++) if (![2, 6].includes(i % 7)) parts.push(box(-1.27 + i * 0.15 + 0.07, 2.01, 1.3, 0.08, 0.08, 0.28, INK));
  for (let i = 1; i < 18; i++) parts.push(box(-1.35 + i * 0.15, 1.996, 1.42, 0.012, 0.012, 0.5, 0x6d685c));
  for (const [x, z] of [[-1.25, 0.95], [1.25, 0.95], [-0.7, -1.3]]) parts.push(can(x, 0.95, z, 0.17, 0.1, 1.3, INK, LAMP.gloss), can(x, 0.2, z, 0.16, 0.16, 0.26, 0xe4b04a, LAMP.chrome));
  parts.push(part(new THREE.CylinderGeometry(0.04, 0.04, 1.5, 10).rotateZ(-0.35).translate(0.95, 2.85, 0.2), 0xe4b04a, LAMP.chrome));
  return parts;
}

function snail() {
  const CREAM = 0xfff3df, SHELL = 0xff8a3c, PLUM = 0x43214f;
  // Side on: its head to +x
  const parts = [limb([[-2.5, 0.12, 0, 0.1], [-1.4, 0.4, 0, 0.42], [0.4, 0.5, 0, 0.55], [1.6, 0.75, 0, 0.55], [2.0, 1.7, 0, 0.5], [2.15, 2.55, 0, 0.52], [2.3, 2.95, 0, 0.3]], CREAM, 18, 34)];
  parts.push(part(new THREE.SphereGeometry(1.5, 30, 22).scale(1, 1, 0.62).translate(-0.35, 2.05, 0), SHELL));
  for (const s of [-1, 1]) {
    const coil = Array.from({ length: 40 }, (_, i) => { const a = i / 39 * Math.PI * 4.6, r = 0.1 + i / 39 * 1.12; return [-0.35 + Math.cos(a) * r, 2.05 + Math.sin(a) * r, s * 0.95 * Math.sqrt(Math.max(0.02, 1 - (r / 1.5) ** 2)), 0.085]; });
    parts.push(limb(coil, PLUM, 8, 90));
    parts.push(limb([[2.25, 2.8, s * 0.22, 0.09], [2.4, 3.5, s * 0.34, 0.07], [2.42, 3.8, s * 0.38, 0.07]], CREAM, 8, 8), ball(2.42, 3.92, s * 0.38, 0.17, CREAM), ball(2.6, 2.55, s * 0.36, 0.17, 0xffffff, LAMP.gloss), ball(2.7, 2.56, s * 0.42, 0.09, PLUM, LAMP.gloss));
  }
  return parts;
}

function boulders() {
  const parts = [], shades = [0x8d8a84, 0x75726c, 0xa5a29b, 0x807a70];
  [[-1.5, 0.7, 0, 1.15], [0.4, 0.75, 0.3, 1.25], [1.9, 0.55, -0.1, 0.85], [-0.6, 1.9, -0.1, 0.95], [0.9, 1.85, -0.3, 0.75], [-2.6, 0.35, 0.3, 0.55]].forEach(([x, y, z, r], i) => {
    const rock = new THREE.IcosahedronGeometry(r, 1), at = rock.attributes.position;
    for (let k = 0; k < at.count; k++) { const px = at.getX(k), py = at.getY(k), pz = at.getZ(k), f = 0.9 + 0.16 * Math.sin(px * 4.1 + i * 7) * Math.cos(py * 3.7 + pz * 4.3 + i); at.setXYZ(k, px * f + x, py * f * 0.85 + y, pz * f * 0.9 + z); }
    rock.computeVertexNormals();
    parts.push(part(rock, shades[i % 4], LAMP.matt));
  });
  // The guitar stands against the heap
  const body = new THREE.Shape();
  body.moveTo(0, -0.95);
  body.bezierCurveTo(1.0, -1.0, 1.0, -0.1, 0.55, 0.05);
  body.bezierCurveTo(0.6, 0.4, 0.95, 0.5, 0.75, 0.9);
  body.bezierCurveTo(0.5, 0.9, 0.35, 0.55, 0.16, 0.62);
  body.lineTo(-0.16, 0.62);
  body.bezierCurveTo(-0.4, 0.6, -0.5, 1.05, -0.85, 1.0);
  body.bezierCurveTo(-1.0, 0.5, -0.6, 0.4, -0.55, 0.05);
  body.bezierCurveTo(-1.0, -0.1, -1.0, -1.0, 0, -0.95);
  const lean = (geometry) => geometry.rotateX(-0.2).rotateZ(-0.32).translate(-0.1, 1.45, 1.45), block = (x, y, z, w, h, d) => lean(new THREE.BoxGeometry(w, h, d).translate(x, y, z));
  parts.push(part(lean(new THREE.ExtrudeGeometry(body, { depth: 0.16, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 3, curveSegments: 14 })), 0xffb81c, LAMP.gloss));
  parts.push(part(block(0, 1.55, 0.24, 0.2, 2.3, 0.1), 0x5a3a20), part(block(0.03, 2.9, 0.2, 0.34, 0.55, 0.1), INK, LAMP.gloss));
  for (const y of [-0.15, 0.25]) parts.push(part(block(0, y, 0.24, 0.42, 0.12, 0.05), INK));
  parts.push(part(block(0, -0.5, 0.25, 0.4, 0.09, 0.08), 0xc9cdd0, LAMP.chrome));
  for (let i = -2; i <= 2; i++) parts.push(part(block(i * 0.032, 1.15, 0.31, 0.01, 3.3, 0.01), 0xd8dadc, LAMP.chrome));
  return parts;
}

function silos() {
  const parts = [], WHITE = 0xf0ede4, TEAL = 0x1f7f8c;
  for (const x of [-1.35, 1.35]) {
    parts.push(can(x, 3.6, 0, 1.15, 1.15, 4.2, WHITE), can(x, 5.95, 0, 0.25, 1.15, 0.5, TEAL), can(x, 0.95, 0, 1.15, 0.25, 1.1, TEAL), can(x, 4.6, 0, 1.17, 1.17, 0.5, 0xff8a3c));
    for (const [a, b] of [[-0.8, -0.8], [0.8, -0.8], [-0.8, 0.8], [0.8, 0.8]]) parts.push(can(x + a, 0.8, b, 0.08, 0.08, 1.6, 0x55595d));
    for (const y of [2.4, 3.6, 5.4]) parts.push(part(new THREE.TorusGeometry(1.16, 0.035, 8, 32).rotateX(Math.PI / 2).translate(x, y, 0), 0x9aa0a4, LAMP.chrome));
  }
  for (const z of [1.2, 1.5]) parts.push(can(0, 3.1, z, 0.03, 0.03, 6.2, 0x55595d, LAMP.none, 8));
  for (let i = 0; i < 20; i++) parts.push(box(0, 0.3 + i * 0.3, 1.35, 0.03, 0.03, 0.3, 0x55595d));
  return parts;
}

function bin() {
  const parts = [can(0, 1.55, 0, 1.35, 1.1, 3.1, 0x9aa3a6, LAMP.none, 40), can(0, 3.08, 0, 1.28, 1.28, 0.1, 0x17181b, LAMP.matt)];
  for (let i = 0; i < 20; i++) { const a = i / 20 * Math.PI * 2; parts.push(part(new THREE.CylinderGeometry(0.075, 0.065, 2.7, 6).rotateX(0.081).translate(0, 1.55, 1.24).rotateY(a), 0x7c8588)); }
  for (const y of [0.1, 3.1]) parts.push(part(new THREE.TorusGeometry(y > 1 ? 1.37 : 1.12, 0.07, 10, 40).rotateX(Math.PI / 2).translate(0, y, 0), 0xb8c0c3));
  for (const [x, y, z, r, hex] of [[-0.6, 3.25, 0.3, 0.6, 0x17181b], [0.55, 3.3, 0.35, 0.62, 0xe8e6e0], [0, 3.4, -0.5, 0.7, 0x17181b]]) parts.push(ball(x, y, z, r, hex, LAMP.gloss, 0.85));
  parts.push(part(new THREE.SphereGeometry(1.5, 36, 10, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.36, 1).rotateZ(0.42).translate(-0.35, 4.0, 0), 0xb8c0c3), part(new THREE.TorusGeometry(0.28, 0.06, 8, 20, Math.PI).rotateZ(0.42).translate(-0.58, 4.5, 0), 0x7c8588));
  for (const s of [-1, 1]) {
    parts.push(part(new THREE.TorusGeometry(0.34, 0.065, 8, 22, Math.PI).rotateZ(-s * Math.PI / 2).translate(s * 1.28, 2.2, 0), 0x7c8588));
    parts.push(ball(s * 0.42, 2.1, 1.22, 0.27, 0xffffff, LAMP.gloss), ball(s * 0.42 + 0.06, 2.06, 1.44, 0.13, INK, LAMP.gloss));
  }
  parts.push(part(new THREE.TorusGeometry(0.5, 0.06, 8, 24, Math.PI).rotateZ(Math.PI).rotateX(-0.08).translate(0, 1.5, 1.32), INK));
  return parts;
}

const MASCOTS = { bananas, pianos, parcel: snail, gravel: boulders, concrete: silos, garbage: bin };
const mascot = (firm) => MASCOTS[firm]();

export { mascot };
