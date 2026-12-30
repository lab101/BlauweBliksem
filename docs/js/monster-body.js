import * as THREE from 'three/webgpu';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { guard, pipe, shell } from './scooter-shapes.js';
import { loft, profile, sectionCurve } from './sports-car-loft.js';

// All heights are above the lifted floor of the body
const LIFT = 1.05, TYRE = 0.86, AXLE = 1.92;
const ARCH = 1, HUB = TYRE - LIFT; // the arches, around the axles
const NOSE = 2.74, SPLIT = -0.86, TAIL = -2.72; // the cab ends and the cargo bed starts at SPLIT

const halfWidth = profile([[-0.9, 0.95], [0, 0.945], [1, 0.96], [1.9, 0.95], [2.35, 0.88], [2.62, 0.75], [2.74, 0.62]]);
const bonnet = profile([[-0.9, 1.06], [0.6, 1.1], [1.1, 1.13], [1.7, 1.1], [2.2, 1.02], [2.55, 0.9], [2.74, 0.78]]);
const shoulder = profile([[-0.9, 1], [0.6, 1], [1.4, 1.02], [2, 0.98], [2.45, 0.87], [2.74, 0.72]]);
const sill = profile([[-0.9, 0.42], [1.6, 0.42], [2.3, 0.44], [2.74, 0.5]]);

const mirrored = (points) => [...points, ...points.slice(0, -1).reverse().map(([x, y]) => [-x, y])];
const box = (w, h, d, r = 0.03, round = 2) => new RoundedBoxGeometry(w, h, d, round, Math.min(r, w / 2.1, h / 2.1, d / 2.1));

function boltShape(size) {
  const outline = [[2.2, 10.2], [-7.4, -1.4], [-1.4, -1.4], [-3.2, -10.2], [7.4, 2.4], [0.8, 2.4]];
  return new THREE.Shape(outline.map(([x, y]) => new THREE.Vector2(x * size / 20, y * size / 20)));
}
const bolt = (size, depth) => new THREE.ExtrudeGeometry(boltShape(size), { depth, bevelThickness: depth * 0.4, bevelSize: 0.012, bevelSegments: 2 });

function front() {
  const sections = [], round = 0.16, long = 64;
  for (let i = 0; i <= long; i++) {
    const z = SPLIT + (NOSE - SPLIT) * i / long, edge = Math.min((z - SPLIT) * 4, NOSE - z);
    const squeeze = edge >= round ? 1 : Math.max(0.02, Math.sqrt(1 - (1 - edge / round) ** 2));
    const w = halfWidth(z), low = sill(z), high = shoulder(z), top = bonnet(z), middle = (low + high) / 2;
    const points = mirrored([
      [0, low], [w * 0.84, low], [w * 0.96, low + 0.06], [w * 0.985, low + 0.2], [w, high - 0.2], [w * 0.985, high - 0.07],
      [w * 0.91, high], [w * 0.74, high + (top - high) * 0.3], [w * 0.6, high + (top - high) * 0.88], [w * 0.3, top], [0, top + 0.012]
    ]);
    sections.push(sectionCurve(points, 60).map((p) => new THREE.Vector3(p.x * (0.8 + squeeze * 0.2), middle + (p.y - middle) * squeeze, z)));
  }
  return loft(sections)[0];
}

const roof = profile([[-0.94, 1], [-0.9, 1.3], [-0.84, 1.56], [-0.7, 1.71], [-0.3, 1.765], [0.1, 1.75], [0.36, 1.67], [0.7, 1.4], [1.08, 1.04]]);
const roofWidth = profile([[-0.94, 0.68], [-0.4, 0.7], [0.3, 0.69], [1.08, 0.74]]);
const beltWidth = profile([[-0.94, 0.8], [-0.5, 0.86], [0.4, 0.86], [1.08, 0.78]]);

// The roof with its windows: [paint, glass]
function cabin() {
  const sections = [], from = -0.94, long = 2.02;
  for (let i = 0; i <= 110; i++) {
    const z = from + long * i / 110, base = 0.96, top = Math.max(base + 0.02, roof(z)), rise = top - base;
    sections.push(sectionCurve(mirrored([
      [beltWidth(z), base], [beltWidth(z) * 0.985, base + rise * 0.25], [roofWidth(z) * 1.08, base + rise * 0.74],
      [roofWidth(z) * 0.97, base + rise * 0.92], [roofWidth(z) * 0.6, top - rise * 0.014], [0, top]
    ]), 64).map((p) => new THREE.Vector3(p.x, p.y, z)));
  }
  return loft(sections, 2, (u, v) => {
    const z = from + long * u, side = Math.min(v, 1 - v);
    if (side < 0.24) return side > 0.07 && z > -0.7 && z < 0.56 && Math.abs(z + 0.3) > 0.03 ? 1 : 0;
    return side > 0.285 && ((z > 0.4 && z < 1) || (z < -0.85 && z > -0.92)) ? 1 : 0;
  });
}

// The open cargo bed: rounded walls around a black floor
function bed() {
  const outline = new THREE.Shape(), w = 0.93, wall = 0.13;
  outline.moveTo(-w + 0.12, 0.45);
  outline.lineTo(w - 0.12, 0.45);
  outline.quadraticCurveTo(w, 0.45, w, 0.6);
  outline.lineTo(w, 1);
  outline.quadraticCurveTo(w, 1.05, w - 0.05, 1.05);
  outline.lineTo(w - wall, 1.05);
  outline.lineTo(w - wall, 0.62);
  outline.lineTo(wall - w, 0.62);
  outline.lineTo(wall - w, 1.05);
  outline.lineTo(0.05 - w, 1.05);
  outline.quadraticCurveTo(-w, 1.05, -w, 1);
  outline.lineTo(-w, 0.6);
  outline.quadraticCurveTo(-w, 0.45, 0.12 - w, 0.45);
  return new THREE.ExtrudeGeometry(outline, { depth: SPLIT - TAIL - 0.12, bevelThickness: 0.025, bevelSize: 0.02, bevelSegments: 3, curveSegments: 8 }).translate(0, 0, TAIL + 0.06);
}

// The bodywork as [material, geometry] pairs, nose towards +z
function bodyParts() {
  const parts = [], pose = new THREE.Matrix4();
  const add = (geometry, material, [x, y, z] = [0, 0, 0], [rx, ry, rz] = [0, 0, 0]) => {
    // Roof and windows share their points, so each part gets its own
    const own = geometry.index ? geometry.toNonIndexed() : geometry;
    parts.push([material, own.applyMatrix4(pose.makeRotationFromEuler(new THREE.Euler(rx, ry, rz)).setPosition(x, y, z))]);
  };
  const [top, windows] = cabin();
  add(front(), 'paint');
  add(top, 'paint');
  add(windows, 'glass');
  add(bed(), 'paint');
  add(box(1.62, 0.02, SPLIT - TAIL - 0.14), 'black', [0, 0.65, (SPLIT + TAIL) / 2]);
  add(box(1.8, 0.5, 0.09, 0.04), 'paint', [0, 0.8, TAIL + 0.02]);
  add(bolt(0.36, 0.02), 'yellow', [0, 0.8, TAIL - 0.04], [0, Math.PI, 0]);

  for (const z of [-AXLE, AXLE]) {
    for (const side of [-1, 1]) {
      add(new THREE.CylinderGeometry(ARCH, ARCH, 0.42, 30, 1, true, 0, Math.PI).rotateZ(Math.PI / 2), 'liner', [side * 0.73, HUB, z]);
      add(guard(ARCH + 0.02, 0.17, 0.62, Math.PI - 0.62), 'black', [side * 1.01, HUB, z]);
      add(guard(ARCH + 0.045, 0.1, 0.66, Math.PI - 0.66), 'paint', [side * 0.985, HUB, z]);
    }
  }

  // The air scoop on the bonnet
  add(shell([[1.1, 0.98, 0.2, 0.02], [1.17, 1.15, 0.27, 0.07], [1.2, 1.5, 0.28, 0.095], [1.17, 1.82, 0.27, 0.09]], { square: 4 }), 'paint');
  add(box(0.44, 0.1, 0.03), 'black', [0, 1.17, 1.83], [-0.08, 0, 0]);
  for (const x of [-0.13, 0, 0.13]) add(box(0.02, 0.1, 0.03, 0.008), 'chrome', [x, 1.17, 1.842], [-0.08, 0, 0]);

  // The face
  add(box(1.12, 0.3, 0.1, 0.09), 'chrome', [0, 0.69, 2.7]);
  add(box(1.04, 0.23, 0.1, 0.07), 'black', [0, 0.69, 2.715]);
  for (const up of [-0.066, 0, 0.066]) {
    for (const side of [-1, 1]) add(box(0.36, 0.022, 0.05, 0.01), 'chrome', [side * 0.31, 0.69 + up, 2.758], [0, 0, side * 0.12]);
  }
  add(bolt(0.3, 0.03), 'yellow', [0, 0.69, 2.785]);
  add(shell([[0.47, 2.52, 0.94, 0.06], [0.47, 2.72, 0.93, 0.085], [0.47, 2.86, 0.86, 0.075], [0.47, 2.92, 0.8, 0.03]], { square: 3.4 }), 'chrome');
  for (const side of [-1, 1]) {
    add(new THREE.SphereGeometry(1, 26, 16).scale(0.135, 0.135, 0.07), 'lamp', [side * 0.7, 0.73, 2.62], [0, side * 0.3, 0]);
    add(new THREE.TorusGeometry(0.14, 0.024, 10, 30), 'chrome', [side * 0.7, 0.73, 2.625], [0, side * 0.3, 0]);
    add(new THREE.SphereGeometry(1, 16, 10).scale(0.07, 0.035, 0.04), 'amber', [side * 0.8, 0.54, 2.6], [0, side * 0.5, 0]);
    add(box(0.09, 0.26, 0.05, 0.02), 'tail', [side * 0.82, 0.83, TAIL - 0.03]);
    add(box(0.09, 0.07, 0.05, 0.02), 'reverse', [side * 0.82, 0.62, TAIL - 0.03]);
    add(bolt(0.56, 0.016).rotateZ(-0.35).rotateY(side * Math.PI / 2), 'yellow', [side * 0.948, 0.69, -0.02]);
    // Mirrors, door handles and steps
    add(new THREE.SphereGeometry(1, 20, 14).scale(0.12, 0.1, 0.07), 'paint', [side * 1.06, 1.2, 0.66]);
    add(new THREE.SphereGeometry(1, 16, 10).scale(0.095, 0.078, 0.03), 'glass', [side * 1.06, 1.2, 0.605]);
    add(pipe([[side * 0.84, 1.06, 0.72], [side * 0.94, 1.1, 0.7], [side * 1.02, 1.16, 0.67]], 0.018, 8), 'black');
    add(box(0.025, 0.03, 0.17, 0.012), 'chrome', [side * 0.955, 0.93, -0.42]);
    add(pipe([[side * 0.78, 0.4, 0.78], [side * 1.03, 0.27, 0.66], [side * 1.05, 0.26, 0], [side * 1.03, 0.27, -0.66], [side * 0.78, 0.4, -0.78]], 0.05, 30), 'chrome');
  }
  add(box(1.5, 0.13, 0.16, 0.05), 'chrome', [0, 0.47, TAIL - 0.08]);
  return parts.map(([material, geometry]) => [material, geometry.translate(0, LIFT, 0)]);
}

export { bodyParts, bolt, box, ARCH, AXLE, LIFT, TYRE };
