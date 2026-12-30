import * as THREE from 'three/webgpu';
import { bolt, box, AXLE, LIFT, TYRE } from './monster-body.js';
import { lathe, pipe } from './scooter-shapes.js';

const WIDTH = 0.66, TRACK = 1.3;
const STACK = { across: 0.68, up: LIFT + 2.52, along: -1.3 }; // where the exhaust pipes end

const rod = (a, b, radius) => pipe([a, a.map((v, i) => (v + b[i]) / 2), b], radius, 3);

function coil(a, b, radius, turns) {
  const from = new THREE.Vector3(...a), way = new THREE.Vector3(...b).sub(from), long = way.length();
  const turn = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), way.normalize());
  const points = Array.from({ length: turns * 10 + 1 }, (_, i) => {
    const angle = i / 10 * Math.PI * 2;
    return new THREE.Vector3(Math.cos(angle) * radius, i / (turns * 10) * long, Math.sin(angle) * radius).applyQuaternion(turn).add(from);
  });
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), turns * 10, 0.02, 5);
}

// Everything between the body and the wheels, the roll bar and the exhaust pipes, as [material, geometry] pairs
function frameParts() {
  const parts = [], add = (material, geometry) => parts.push([material, geometry]);
  const floor = LIFT + 0.36, bar = LIFT + 2;
  for (const side of [-1, 1]) {
    add('steel', box(0.14, 0.2, 4.7, 0.04).translate(side * 0.5, floor - 0.06, 0));
    // Upright pipes with a shield around them, bent back at the top
    add('chrome', pipe([[side * 0.68, LIFT + 0.6, -1.08], [side * 0.68, LIFT + 1.2, -1.08], [side * 0.68, LIFT + 2.1, -1.08], [side * 0.68, LIFT + 2.38, -1.14], [side * 0.68, STACK.up - 0.02, STACK.along + 0.02]], 0.07, 30));
    add('steel', lathe([[0.09, 0], [0.105, 0.03], [0.105, 0.77], [0.09, 0.8]], 24).rotateZ(Math.PI / 2).translate(side * 0.68, LIFT + 1.05, -1.08));
    for (const up of [1.12, 1.78]) add('chrome', new THREE.TorusGeometry(0.106, 0.014, 8, 24).rotateX(Math.PI / 2).translate(side * 0.68, LIFT + up, -1.08));
    add('yellow', pipe([[side * 0.76, LIFT + 1.05, -2.34], [side * 0.7, LIFT + 1.55, -1.86], [side * 0.62, bar - 0.02, -1.42]], 0.045, 14));
    for (const end of [-1, 1]) {
      const z = end * AXLE;
      for (const lean of [-0.3, 0.3]) {
        const low = [side * 0.84, TYRE + 0.08, z + lean], high = [side * 0.6, floor + 0.32, z + lean * 0.5];
        add('chrome', rod(low, high, 0.042));
        add('yellow', coil(low, high, 0.082, 7));
      }
      add('chrome', rod([side * 0.36, TYRE - 0.1, z], [side * 0.5, floor - 0.08, z - end * 1.3], 0.045));
    }
  }
  add('yellow', pipe([[-0.8, LIFT + 1.05, -1.42], [-0.76, LIFT + 1.7, -1.42], [-0.6, bar, -1.42], [0, bar + 0.02, -1.42], [0.6, bar, -1.42], [0.76, LIFT + 1.7, -1.42], [0.8, LIFT + 1.05, -1.42]], 0.052, 50));
  for (const x of [-0.45, -0.15, 0.15, 0.45]) {
    add('black', lathe([[0.03, -0.1], [0.09, -0.06], [0.12, 0.03], [0.125, 0.06]], 22).rotateY(-Math.PI / 2).translate(x, bar + 0.17, -1.4));
    add('lamp', new THREE.SphereGeometry(1, 20, 12).scale(0.112, 0.112, 0.04).translate(x, bar + 0.17, -1.345));
  }
  // The guard in front of the grille
  const nose = 2.98;
  add('chrome', pipe([[-0.62, LIFT + 0.4, 2.86], [-0.6, LIFT + 0.55, nose], [-0.52, LIFT + 0.9, nose], [-0.4, LIFT + 0.98, nose], [0.4, LIFT + 0.98, nose], [0.52, LIFT + 0.9, nose], [0.6, LIFT + 0.55, nose], [0.62, LIFT + 0.4, 2.86]], 0.042, 60));
  for (const end of [-1, 1]) {
    add('steel', rod([-TRACK + 0.2, TYRE, end * AXLE], [TRACK - 0.2, TYRE, end * AXLE], 0.1));
    add('steel', new THREE.SphereGeometry(0.25, 22, 16).scale(1, 1, 0.9).translate(0, TYRE, end * AXLE));
    add('chrome', new THREE.SphereGeometry(0.13, 18, 12).scale(1, 1, 0.6).translate(0, TYRE, end * (AXLE + 0.21)));
  }
  return parts;
}

// Axle along x, the same on both sides: a fat round tyre with curved lugs around a deep rim with a yellow bolt
function wheelParts() {
  const parts = [], add = (material, geometry) => parts.push([material, geometry]), half = WIDTH / 2, R = TYRE - 0.06;
  add('rubber', lathe([[0.45, -half * 0.84], [0.52, -half * 0.96], [0.64, -half], [0.73, -half * 0.95], [R - 0.015, -half * 0.8], [R, -half * 0.55], [R + 0.004, 0], [R, half * 0.55], [R - 0.015, half * 0.8], [0.73, half * 0.95], [0.64, half], [0.52, half * 0.96], [0.45, half * 0.84]], 56));
  const lugs = 20;
  for (let i = 0; i < lugs; i++) {
    for (const side of [-1, 1]) {
      const angle = (i + (side > 0 ? 0.5 : 0)) / lugs * Math.PI * 2;
      const lug = box(half * 0.98, 0.1, 0.135, 0.028, 1).rotateY(side * 0.38).translate(side * half * 0.5, R + 0.012, 0);
      const edge = box(0.07, 0.17, 0.11, 0.025, 1).rotateZ(side * 0.42).translate(side * half * 0.95, R - 0.075, -0.09);
      add('rubber', lug.rotateX(angle));
      add('rubber', edge.rotateX(angle));
    }
  }
  for (const side of [-1, 1]) {
    const at = (list) => list.map(([r, x]) => [r, side * x * half]);
    add('chrome', lathe(at([[0.4, 0.5], [0.42, 0.74], [0.45, 0.86], [0.475, 0.93], [0.49, 0.9], [0.485, 0.82]]), 44));
    add('dark', lathe(at([[0.001, 0.38], [0.4, 0.42], [0.41, 0.6]]), 36));
    for (let i = 0; i < 6; i++) {
      add('blue', box(0.07, 0.34, 0.13, 0.03).rotateZ(-side * 0.16).translate(side * half * 0.6, 0.25, 0).rotateX(i * Math.PI / 3));
    }
    for (let i = 0; i < 18; i++) add('chrome', new THREE.SphereGeometry(0.017, 8, 6).translate(side * half * 0.92, 0.468, 0).rotateX(i / 18 * Math.PI * 2));
    add('blue', lathe(at([[0.001, 0.86], [0.1, 0.84], [0.15, 0.74], [0.16, 0.5]]), 28));
    add('yellow', bolt(0.26, 0.02).rotateY(side * Math.PI / 2).translate(side * half * 0.85, 0, 0));
  }
  return parts;
}

export { frameParts, wheelParts, STACK, TRACK };
