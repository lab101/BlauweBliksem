import * as THREE from 'three/webgpu';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { loft, profile, sectionCurve } from './sports-car-loft.js';
import { AXLE, WHEEL_RADIUS } from './sports-car-wheel.js';

const NOSE = 2.28;
const TAIL = -2.22;
const ARCH = WHEEL_RADIUS + 0.055;

const halfWidth = profile([[-2.22, 0.86], [-1.9, 0.93], [-1.3, 0.985], [-0.6, 0.93], [0.2, 0.915], [0.8, 0.94], [1.3, 0.965], [1.8, 0.9], [2.1, 0.76], [2.28, 0.6]]);
const deck = profile([[-2.22, 0.9], [-1.9, 0.955], [-1.2, 0.96], [0, 0.9], [0.8, 0.83], [1.3, 0.74], [1.8, 0.63], [2.1, 0.54], [2.28, 0.47]]);
const shoulder = profile([[-2.22, 0.84], [-1.8, 0.91], [-1.3, 0.93], [-0.7, 0.86], [0, 0.8], [0.7, 0.8], [1.25, 0.8], [1.7, 0.71], [2.1, 0.56], [2.28, 0.46]]);
const floor = profile([[-2.22, 0.36], [-1.9, 0.24], [-1.3, 0.17], [1.3, 0.16], [2, 0.17], [2.28, 0.22]]);

const mirrored = (points) => [...points, ...points.slice(0, -1).reverse().map(([x, y]) => [-x, y])];

function shellSection(z, squeeze) {
  const w = halfWidth(z);
  const low = floor(z);
  const high = shoulder(z);
  const top = deck(z);
  const middle = (low + high) / 2;
  const points = mirrored([
    [0, low], [w * 0.8, low], [w * 0.95, low + 0.05], [w * 0.965, low + 0.16], [w * 0.985, middle + 0.02],
    [w, high - 0.17], [w * 0.965, high - 0.05], [w * 0.86, high], [w * 0.62, (high + top) / 2 + 0.004], [w * 0.3, top - 0.006], [0, top],
  ]);
  return sectionCurve(points, 96).map((p) => new THREE.Vector3(p.x * (0.72 + squeeze * 0.28), middle + (p.y - middle) * squeeze, z));
}

function shell() {
  const sections = [];
  const rounding = 0.14;
  for (let i = 0; i <= 120; i++) {
    const z = TAIL + ((NOSE - TAIL) * i) / 120;
    const edge = Math.min(z - TAIL, NOSE - z);
    const squeeze = edge >= rounding ? 1 : Math.sqrt(1 - (1 - edge / rounding) ** 2);
    sections.push(shellSection(z, Math.max(0.02, squeeze)));
  }
  return loft(sections)[0];
}

const roof = profile([[-1.75, 0.78], [-1.5, 0.92], [-1.25, 1.04], [-0.8, 1.16], [-0.35, 1.215], [0, 1.21], [0.3, 1.14], [0.7, 0.97], [1.08, 0.79]]);
const roofWidth = profile([[-1.75, 0.5], [-1, 0.56], [-0.3, 0.585], [0.2, 0.585], [1.08, 0.66]]);
const beltWidth = profile([[-1.75, 0.58], [-1.1, 0.76], [-0.4, 0.83], [0.3, 0.83], [1.08, 0.72]]);

function cabin() {
  const sections = [];
  for (let i = 0; i <= 100; i++) {
    const z = -1.75 + (2.83 * i) / 100;
    const base = Math.min(shoulder(z), deck(z)) - 0.12;
    const top = Math.max(roof(z), base + 0.02);
    const rise = top - base;
    sections.push(sectionCurve(mirrored([
      [beltWidth(z), base], [beltWidth(z) * 0.97, base + rise * 0.25], [roofWidth(z) * 1.1, base + rise * 0.72],
      [roofWidth(z) * 0.93, base + rise * 0.93], [roofWidth(z) * 0.5, top - rise * 0.012], [0, top],
    ]), 80).map((p) => new THREE.Vector3(p.x, p.y, z)));
  }
  const isGlass = (u, v) => {
    const z = -1.75 + 2.83 * u;
    const side = Math.min(v, 1 - v);
    if (side < 0.235) return side > 0.06 && z > -0.95 && z < 0.72 && Math.abs(z + 0.42) > 0.035;
    if (side < 0.285) return false;
    return (z > 0.22 && z < 1) || (z < -0.72 && z > -1.35);
  };
  return loft(sections, 2, (u, v) => (isGlass(u, v) ? 1 : 0));
}

// The body's parts as [material name, geometry] pairs, nose towards +z.
function bodyParts() {
  const parts = [];
  const pose = new THREE.Matrix4();
  const add = (geometry, material, [x, y, z] = [0, 0, 0], [rx, ry, rz] = [0, 0, 0]) => {
    pose.makeRotationFromEuler(new THREE.Euler(rx, ry, rz)).setPosition(x, y, z);
    parts.push([material, geometry.applyMatrix4(pose)]);
  };
  const box = (w, h, d, r = 0.03) => new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2.1, h / 2.1, d / 2.1));

  add(shell(), 'paint');
  const [roofPanel, windows] = cabin();
  add(roofPanel, 'paint');
  add(windows, 'glass');
  for (const z of [-AXLE, AXLE]) {
    for (const side of [-1, 1]) {
      add(new THREE.CylinderGeometry(ARCH, ARCH, 0.42, 36, 1, true).rotateZ(Math.PI / 2), 'liner', [side * 0.68, WHEEL_RADIUS, z]);
      add(new THREE.CircleGeometry(ARCH, 36).rotateY((side * Math.PI) / 2), 'black', [side * 0.48, WHEEL_RADIUS, z]);
    }
  }

  add(box(1.36, 0.03, 0.5), 'carbon', [0, 0.165, 1.98]);
  add(new THREE.TorusGeometry(0.045, 0.012, 10, 24), 'hook', [0.36, 0.23, 2.27], [0, 0.5, 0]);
  add(new THREE.TorusGeometry(0.045, 0.012, 10, 24), 'hook', [-0.62, 0.3, -2.26], [0, 0.4, 0]);
  add(box(0.86, 0.13, 0.12), 'black', [0, 0.31, 2.215]);
  add(box(1.9, 0.07, 1.75), 'carbon', [0, 0.16, 0]);
  add(box(1.44, 0.2, 0.2), 'black', [0, 0.42, -2.17]);
  add(box(1.46, 0.05, 0.35), 'carbon', [0, 0.25, -2.08], [0.25, 0, 0]);
  for (let i = -3; i <= 3; i++) add(box(0.018, 0.13, 0.36, 0.005), 'carbon', [i * 0.19, 0.24, -2.1]);
  add(box(1.62, 0.1, 0.05), 'black', [0, 0.75, -2.185]);

  for (const side of [-1, 1]) {
    add(box(0.2, 0.012, 0.16, 0.005), 'carbon', [side * 0.79, 0.4, 1.98], [0.14, side * 0.5, side * -0.18]);
    add(box(0.17, 0.012, 0.14, 0.005), 'carbon', [side * 0.8, 0.3, 2.0], [0.14, side * 0.5, side * -0.18]);
    add(box(0.34, 0.15, 0.1), 'black', [side * 0.52, 0.31, 2.14], [0, side * 0.42, 0]);
    add(new THREE.SphereGeometry(1, 28, 18).scale(0.1, 0.035, 0.24), 'lamp', [side * 0.655, 0.635, 1.82], [0.2, side * 0.32, side * -0.22]);
    add(box(0.52, 0.055, 0.05), 'tail', [side * 0.5, 0.75, -2.2], [0, side * 0.12, 0]);
    add(box(0.12, 0.05, 0.02, 0.01), 'reverse', [side * 0.36, 0.44, -2.275]);
    add(new THREE.CylinderGeometry(0.055, 0.055, 0.16, 24, 1, true).rotateX(Math.PI / 2), 'chrome', [side * 0.5, 0.4, -2.27]);
    add(new THREE.CircleGeometry(0.052, 24).rotateY(Math.PI), 'black', [side * 0.5, 0.4, -2.3]);
    add(new THREE.SphereGeometry(1, 24, 16).scale(0.03, 0.13, 0.085), 'black', [side * 0.932, 0.6, -0.74], [0.35, 0, 0]);
    add(new THREE.SphereGeometry(1, 20, 14).scale(0.11, 0.065, 0.075), 'paint', [side * 0.99, 0.93, 0.5]);
    add(box(0.2, 0.02, 0.04, 0.01), 'carbon', [side * 0.86, 0.89, 0.5], [0, 0, side * 0.2]);
    add(box(0.03, 0.17, 0.16, 0.01), 'carbon', [side * 0.52, 1.02, -1.98], [-0.2, 0, 0]);
    add(box(0.02, 0.13, 0.32, 0.01), 'carbon', [side * 0.83, 1.13, -2.04]);
  }
  add(box(1.66, 0.028, 0.28, 0.012), 'carbon', [0, 1.12, -2.04], [-0.1, 0, 0]);
  return parts;
}

export { ARCH, bodyParts };
