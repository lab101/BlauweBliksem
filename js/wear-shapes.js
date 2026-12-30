import * as THREE from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// Things people wear and carry, in the bind pose of a person of 1.75 m (pedestrians.js), each on one bone.
// tint: 0 the main colour, 1 the second one, 2 dark, 3 light
const HAND = [0.279, 0.76, 0.0]; // the left palm
const v = (x, y, z) => new THREE.Vector3(x, y, z);
const soft = (shape, tint = 0) => {
  const flat = shape.index ? shape.toNonIndexed() : shape, count = flat.attributes.position.count, clean = new THREE.BufferGeometry();
  clean.setAttribute('position', flat.attributes.position);
  clean.setAttribute('normal', flat.attributes.normal);
  clean.setAttribute('tint', new THREE.BufferAttribute(new Float32Array(count).fill(tint), 1));
  return clean;
};
const ball = (x, y, z, r, tint, [sx, sy, sz] = [1, 1, 1], w = 14, h = 10) => soft(new THREE.SphereGeometry(r, w, h).scale(sx, sy, sz).translate(x, y, z), tint);
const box = (x, y, z, w, h, d, tint) => soft(new THREE.BoxGeometry(w, h, d).translate(x, y, z), tint);
const tube = (points, r, tint, n = 14) => soft(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map((p) => v(...p))), n, r, 6), tint);
const lathe = (points, tint, n = 20, [sx, sz] = [1, 1.17], [x, y, z] = [0, 0, -0.012]) => soft(new THREE.LatheGeometry(points.map(([r, h]) => new THREE.Vector2(r, h)), n).scale(sx, 1, sz).translate(x, y, z), tint);
// A bag with round edges
function pack(x, y, z, w, h, d, tint) {
  const shape = new THREE.SphereGeometry(1, 16, 12), at = shape.attributes.position, sq = (a) => Math.sign(a) * Math.abs(a) ** 0.42;
  for (let i = 0; i < at.count; i++) at.setXYZ(i, sq(at.getX(i)) * w / 2, sq(at.getY(i)) * h / 2, sq(at.getZ(i)) * d / 2);
  shape.computeVertexNormals();
  return soft(shape.translate(x, y, z), tint);
}
// Hair or cloth round the head, open at the face. rows: [y, rx, rz, cz, half the opening (rad), wave]
function hood(rows, tint, n = 22) {
  const position = [], index = [];
  rows.forEach(([y, rx, rz, cz, open, wave = 0]) => {
    for (let i = 0; i <= n; i++) {
      const a = open + (i / n) * (Math.PI * 2 - open * 2), r = 1 + wave * Math.sin(i * 2.6 + y * 60);
      position.push(Math.sin(a) * rx * r, y, cz + Math.cos(a) * rz * r);
    }
  });
  for (let k = 0; k + 1 < rows.length; k++) for (let i = 0; i < n; i++) { const a = k * (n + 1) + i, b = a + n + 1; index.push(a, b, a + 1, a + 1, b, b + 1); }
  const shape = new THREE.BufferGeometry();
  shape.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  shape.setIndex(index);
  shape.computeVertexNormals();
  return soft(shape, tint);
}
const dome = (r, from, top, tint) => lathe([[0.0001, top], [r * 0.38, top - (top - from) * 0.07], [r * 0.7, top - (top - from) * 0.28], [r * 0.92, top - (top - from) * 0.6], [r, from]].reverse(), tint);
const [hx, hy, hz] = HAND;

const SHAPES = {
  cap: ['HEAD', () => [dome(0.0925, 1.683, 1.782, 0), ball(0, 1.782, -0.012, 0.007, 1), soft(new THREE.CylinderGeometry(0.083, 0.086, 0.007, 20, 1, false, -Math.PI / 2, Math.PI).scale(0.92, 1, 1.05).rotateX(0.16).translate(0, 1.688, 0.075), 1)]],
  beanie: ['HEAD', () => [dome(0.0935, 1.69, 1.805, 0), lathe([[0.091, 1.672], [0.0985, 1.676], [0.0985, 1.704], [0.091, 1.708]], 1)]],
  sunhat: ['HEAD', () => [dome(0.093, 1.69, 1.79, 0), lathe([[0.09, 1.694], [0.15, 1.69], [0.205, 1.672], [0.205, 1.668], [0.15, 1.684], [0.09, 1.688]], 0, 28), lathe([[0.0935, 1.692], [0.0965, 1.694], [0.0955, 1.716], [0.092, 1.718]], 1)]],
  hardhat: ['HEAD', () => [dome(0.102, 1.69, 1.81, 0), lathe([[0.1, 1.692], [0.122, 1.688], [0.122, 1.682], [0.1, 1.684]], 0, 24, [1, 1.24], [0, 0, 0.004]), pack(0, 1.795, -0.012, 0.03, 0.035, 0.15, 0)]],
  headscarf: ['HEAD', () => [hood([[1.777, 0.002, 0.002, -0.015, 0.02], [1.765, 0.052, 0.06, -0.015, 0.03], [1.735, 0.083, 0.095, -0.015, 0.05], [1.703, 0.094, 0.11, -0.014, 0.42], [1.66, 0.097, 0.116, -0.013, 0.66], [1.61, 0.094, 0.114, -0.012, 0.72], [1.56, 0.088, 0.106, -0.01, 0.66], [1.522, 0.083, 0.098, -0.004, 0.34], [1.5, 0.09, 0.094, -0.004, 0.02], [1.465, 0.12, 0.1, -0.006, 0.02], [1.42, 0.135, 0.112, -0.004, 0.02]], 0, 26)]],
  bob: ['HEAD', () => [hood([[1.778, 0.002, 0.002, -0.016, 0.02], [1.767, 0.05, 0.058, -0.016, 0.02], [1.738, 0.084, 0.094, -0.016, 0.02], [1.705, 0.094, 0.108, -0.016, 0.12], [1.675, 0.097, 0.112, -0.016, 0.5], [1.63, 0.098, 0.115, -0.018, 0.92, 0.012], [1.58, 0.1, 0.114, -0.02, 1.02, 0.02], [1.535, 0.098, 0.106, -0.022, 1.08, 0.03], [1.512, 0.086, 0.094, -0.022, 1.16, 0.03]], 0, 26)]],
  curls: ['HEAD', () => { const parts = [ball(0, 1.703, -0.032, 0.118, 0, [1.04, 0.94, 0.98])]; for (let i = 0; i < 90; i++) { const h = 1 - (i + 0.5) / 90 * 1.5, a = i * 2.4 + Math.sin(i * 7.3) * 0.35, size = 0.02 + 0.012 * Math.abs(Math.sin(i * 3.1)), r = Math.sqrt(Math.max(0, 1 - h * h)); const x = Math.sin(a) * r * 0.112, y = 1.703 + h * 0.1, z = -0.032 + Math.cos(a) * r * 0.104; if (y < 1.672 && z > 0.01) continue; parts.push(ball(x * 0.99, y, z * 0.99, size, 0, [1, 0.85, 1], 6, 4)); } return parts; }],
  bun: ['HEAD', () => [ball(0, 1.728, -0.12, 0.043, 0, [1.05, 0.95, 0.9]), soft(new THREE.TorusGeometry(0.027, 0.008, 6, 12).rotateX(0.5).translate(0, 1.713, -0.1), 1)]],
  ponytail: ['HEAD', () => [ball(0, 1.71, -0.118, 0.022, 1), hood([[1.72, 0.012, 0.012, -0.13, 0.01], [1.69, 0.027, 0.024, -0.148, 0.01], [1.62, 0.033, 0.026, -0.152, 0.01, 0.05], [1.54, 0.027, 0.02, -0.142, 0.01, 0.05], [1.47, 0.006, 0.005, -0.13, 0.01]], 0, 10)]],
  glasses: ['HEAD', () => [...[-1, 1].flatMap((s) => [soft(new THREE.TorusGeometry(0.0185, 0.0021, 5, 16).scale(1, 0.82, 1).rotateY(s * 0.2).translate(s * 0.032, 1.627, 0.0905), 2), tube([[s * 0.052, 1.632, 0.084], [s * 0.081, 1.632, 0.03], [s * 0.088, 1.622, -0.018]], 0.002, 2, 6)]), tube([[-0.013, 1.63, 0.096], [0, 1.633, 0.099], [0.013, 1.63, 0.096]], 0.002, 2, 4)]],
  headphones: ['HEAD', () => [soft(new THREE.TorusGeometry(0.1, 0.0075, 6, 22, Math.PI).scale(0.98, 1.4, 1.6).translate(0, 1.645, -0.012), 2), ...[-1, 1].map((s) => soft(new THREE.CylinderGeometry(0.034, 0.034, 0.028, 16).rotateZ(Math.PI / 2).translate(s * 0.102, 1.612, -0.01), 0))]],
  scarf: ['CHEST', () => [soft(new THREE.TorusGeometry(0.078, 0.032, 9, 22).rotateX(Math.PI / 2).scale(1.05, 1.15, 1.02).translate(0, 1.505, -0.006), 0), pack(0.045, 1.37, 0.112, 0.07, 0.27, 0.026, 0), pack(0.045, 1.243, 0.118, 0.07, 0.02, 0.024, 1)]],
  backpack: ['CHEST', () => [pack(0, 1.285, -0.18, 0.29, 0.42, 0.15, 0), pack(0, 1.2, -0.262, 0.22, 0.2, 0.05, 1), tube([[-0.03, 1.5, -0.15], [0, 1.53, -0.16], [0.03, 1.5, -0.15]], 0.006, 2, 6), ...[-1, 1].map((s) => tube([[s * 0.09, 1.46, -0.12], [s * 0.115, 1.492, -0.03], [s * 0.12, 1.42, 0.1], [s * 0.125, 1.28, 0.122], [s * 0.15, 1.16, 0.05], [s * 0.13, 1.12, -0.11]], 0.012, 1, 18))]],
  shoulderbag: ['CHEST', () => [pack(-0.215, 0.98, 0.0, 0.09, 0.2, 0.27, 0), pack(-0.255, 1.03, 0.0, 0.02, 0.1, 0.25, 1), tube([[-0.2, 1.06, 0.1], [-0.1, 1.2, 0.128], [0.02, 1.34, 0.122], [0.115, 1.49, -0.01], [0.02, 1.36, -0.125], [-0.1, 1.2, -0.11], [-0.2, 1.06, -0.1]], 0.008, 1, 26)]],
  camera: ['CHEST', () => [pack(0, 1.17, 0.15, 0.12, 0.078, 0.05, 2), soft(new THREE.CylinderGeometry(0.027, 0.03, 0.05, 16).rotateX(Math.PI / 2).translate(0, 1.168, 0.195), 2), box(0, 1.212, 0.15, 0.04, 0.016, 0.03, 3), tube([[-0.06, 1.18, 0.145], [-0.075, 1.36, 0.128], [-0.062, 1.49, 0.03], [0, 1.52, -0.075], [0.062, 1.49, 0.03], [0.075, 1.36, 0.128], [0.06, 1.18, 0.145]], 0.006, 1, 26)]],
  briefcase: ['FOREARM_L', () => [pack(hx, hy - 0.2, hz, 0.075, 0.27, 0.4, 0), tube([[hx, hy - 0.07, hz - 0.06], [hx, hy - 0.015, hz - 0.035], [hx, hy - 0.015, hz + 0.035], [hx, hy - 0.07, hz + 0.06]], 0.009, 2, 10)]],
  shopping: ['FOREARM_L', () => [soft(new THREE.CylinderGeometry(0.17, 0.155, 0.32, 4, 1).rotateY(Math.PI / 4).scale(0.55, 1, 1).translate(hx, hy - 0.29, hz), 0), box(hx + 0.069, hy - 0.29, hz, 0.004, 0.11, 0.11, 1), tube([[hx, hy - 0.13, hz - 0.07], [hx, hy - 0.015, hz], [hx, hy - 0.13, hz + 0.07]], 0.004, 1, 10)]],
  phone: ['FOREARM_R', () => [pack(-hx + 0.028, hy - 0.02, hz + 0.02, 0.012, 0.145, 0.072, 2), box(-hx + 0.0365, hy - 0.02, hz + 0.02, 0.002, 0.125, 0.06, 3)]],
  cup: ['FOREARM_R', () => [soft(new THREE.CylinderGeometry(0.03, 0.038, 0.115, 14).rotateX(Math.PI / 2).translate(-hx + 0.045, hy + 0.005, hz + 0.04), 3), soft(new THREE.CylinderGeometry(0.0365, 0.0355, 0.045, 14).rotateX(Math.PI / 2).translate(-hx + 0.045, hy + 0.005, hz + 0.04), 0), soft(new THREE.CylinderGeometry(0.041, 0.041, 0.012, 14).rotateX(Math.PI / 2).translate(-hx + 0.045, hy + 0.005, hz + 0.1), 2)]],
  cane: ['FOREARM_R', () => [tube([[-hx, hy + 0.012, hz - 0.075], [-hx, hy + 0.03, hz - 0.03], [-hx, hy + 0.02, hz + 0.04], [-hx, hy - 0.05, hz + 0.055]], 0.011, 0, 12), tube([[-hx, hy - 0.05, hz + 0.055], [-hx, hy - 0.72, hz + 0.055]], 0.009, 0, 2)]],
  parcel: ['CHEST', () => [box(0, 1.17, 0.29, 0.42, 0.28, 0.3, 0), box(0, 1.17, 0.29, 0.424, 0.284, 0.055, 1), box(0.11, 1.18, 0.4405, 0.13, 0.09, 0.003, 3)]]
};

function wearShape(kind) {
  const [bone, parts] = SHAPES[kind], geometry = mergeGeometries(parts());
  return { bone, geometry };
}

export { wearShape, SHAPES };
