import * as THREE from 'three/webgpu';
import { bar, flip, plate } from './supercar-shapes.js';
import { rearParts } from './supercar-rear.js';
import { ARCH, AXLE, INTAKE, NOSE, TAIL, WHEEL_RADIUS, bodyLines, cabinLines, skin } from './supercar-lines.js';

const range = (from, to, count) => Array.from({ length: count + 1 }, (_, i) => from + ((to - from) * i) / count);

// Skins the strips between the creases: smooth along the car, with a sharp fold at each crease.
// part(strip, z) names the material, or nothing for a hole.
function folded(places, lines, part) {
  const rows = places.map((z) => lines(z).map(([x, y]) => [x, y, z])), parts = [];
  for (let k = 0; k < rows[0].length - 1; k++) {
    for (const side of [-1, 1]) {
      const whole = new THREE.BufferGeometry(), lists = {}, all = [];
      whole.setAttribute('position', new THREE.Float32BufferAttribute(rows.flatMap((row) => [row[k], row[k + 1]]).flatMap(([x, y, z]) => [x * side, y, z]), 3));
      for (let i = 0; i < rows.length - 1; i++) {
        const a = i * 2, faces = side < 0 ? [a, a + 2, a + 1, a + 1, a + 2, a + 3] : [a, a + 1, a + 2, a + 1, a + 3, a + 2];
        const name = part(k, (places[i] + places[i + 1]) / 2);
        all.push(...faces);
        if (name) (lists[name] ??= []).push(...faces);
      }
      whole.setIndex(all);
      whole.computeVertexNormals();
      for (const [name, index] of Object.entries(lists)) parts.push([name, whole.clone().setIndex(index)]);
    }
  }
  return parts;
}

// Closes the nose or the tail
function cap(z) {
  const half = bodyLines(z), ring = [...half, ...half.slice(1, -1).reverse().map(([x, y]) => [-x, y])];
  const geometry = new THREE.ShapeGeometry(new THREE.Shape(ring.map(([x, y]) => new THREE.Vector2(x, y))));
  return (z > 0 ? geometry : geometry.rotateY(Math.PI)).translate(0, 0, z);
}

function shell() {
  const places = [...range(TAIL, INTAKE[1], 40), ...range(INTAKE[0], NOSE, 64)];
  const body = folded(places, bodyLines, (k, z) => (z > INTAKE[1] && z < INTAKE[0] && k >= 2 && k <= 3 ? 'black' : k === 0 ? 'carbon' : 'paint'));
  const cabin = folded(range(-1.95, 1.28, 90), cabinLines, (k, z) => {
    if (k === 1) return (z < 0.86 && z > -0.56) || (z < -0.66 && z > -1.3) ? 'glass' : 'paint';
    if (k >= 3) return z > 0.2 ? 'glass' : z < -0.8 && z > -1.82 && k === 4 ? 'black' : 'paint';
    return 'paint';
  });
  return [...body, ...cabin, ['black', cap(NOSE)], ['black', cap(TAIL)]];
}

function wheelHouses() {
  return [-AXLE, AXLE].flatMap((z) => [-1, 1].flatMap((side) => [
    ['liner', new THREE.CylinderGeometry(ARCH, ARCH, 0.46, 36, 1, true).rotateZ(Math.PI / 2).translate(side * 0.7, WHEEL_RADIUS, z)],
    ['black', new THREE.CircleGeometry(ARCH, 36).rotateY((side * Math.PI) / 2).translate(side * 0.48, WHEEL_RADIUS, z)]
  ]));
}

function front(side) {
  const on = (x, z, off = 0.004) => [side * x, skin(x, z) + off, z];
  const parts = [];
  // A lamp shaped like a bolt in a dark slit
  const bolt = [on(0.5, 2.13), on(0.7, 1.99), on(0.64, 1.93), on(0.8, 1.68)];
  for (let i = 0; i < 3; i++) {
    parts.push(['black', bar(bolt[i], bolt[i + 1], 0.075, 0.012)], ['lamp', bar(bolt[i].map((v, k) => (k === 1 ? v + 0.008 : v)), bolt[i + 1].map((v, k) => (k === 1 ? v + 0.008 : v)), 0.02, 0.014)]);
  }
  // Blades across the corners of the mouth
  parts.push(['paint', bar([side * 0.18, 0.2, 2.35], [side * 0.36, 0.375, 2.35], 0.022, 0.05)]);
  parts.push(['black', plate(flip([[0, 0], [0.3, 0.02], [0.27, 0.14], [0.03, 0.15]], side), 0.03).rotateY(side * 0.86).translate(side * 0.63, 0.2, 2.325)]);
  parts.push(['paint', bar([side * 0.72, 0.21, 2.28], [side * 0.78, 0.35, 2.2], 0.02, 0.03)]);
  // Vents behind the front wheels and slits in the bonnet
  for (const z of [1.3, 1.22, 1.14]) parts.push(['black', bar(on(0.66, z, 0.002), on(0.79, z - 0.05, 0.002), 0.028, 0.01)]);
  parts.push(['black', bar(on(0.2, 1.62, 0.001), on(0.36, 1.45, 0.001), 0.07, 0.01)]);
  return parts;
}

function flank(side) {
  const parts = [['carbon', bar([side * 0.95, 0.135, 0.86], [side * 0.99, 0.135, -0.86], 0.09, 0.03)]];
  // A fin that splits the intake, and the mirror
  parts.push(['paint', bar([side * 0.78, 0.45, -0.42], [side * 0.985, 0.47, -0.6], 0.018, 0.1)]);
  parts.push(['carbon', bar([side * 0.76, 0.79, 0.62], [side * 0.97, 0.87, 0.55], 0.05, 0.018)]);
  parts.push(['paint', plate(flip([[0, 0.01], [0.2, 0.03], [0.2, 0.09], [0.05, 0.115]], side), 0.11).translate(side * 0.9, 0.845, 0.48)]);
  parts.push(['glass', plate(flip([[0.012, 0.022], [0.19, 0.038], [0.19, 0.084], [0.055, 0.105]], side), 0.004).translate(side * 0.9, 0.845, 0.475)]);
  return parts;
}

// The body's parts as [material name, geometry] pairs, nose towards +z.
function bodyParts() {
  const parts = [...shell(), ...wheelHouses(), ...[-1, 1].flatMap((side) => [...front(side), ...flank(side)]), ...rearParts()];
  const box = (w, h, d, x, y, z, tilt = 0) => new THREE.BoxGeometry(w, h, d).rotateX(tilt).translate(x, y, z);
  parts.push(['carbon', box(1.34, 0.024, 0.34, 0, 0.145, 2.24)], ['carbon', box(1.84, 0.03, 1.8, 0, 0.14, 0)]);
  return parts;
}

export { bodyParts };
