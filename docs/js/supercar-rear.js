import * as THREE from 'three/webgpu';
import { bar, flip, plate } from './supercar-shapes.js';
import { TAIL, cabinLines, skin } from './supercar-lines.js';

const box = (w, h, d, x, y, z, tilt = 0) => new THREE.BoxGeometry(w, h, d).rotateX(tilt).translate(x, y, z);
const bolt = (x, y, z) => new THREE.CylinderGeometry(0.008, 0.008, 0.008, 6).rotateX(Math.PI / 2).translate(x, y, z);
// A flat sheet with corners [x, y] that faces backwards
const sheet = (corners, z) => new THREE.ShapeGeometry(new THREE.Shape(corners.map(([x, y]) => new THREE.Vector2(-x, y)))).rotateY(Math.PI).translate(0, 0, z);
const outline = (corners, z, wide, deep) => corners.map((a, i) => bar([...a, z], [...corners[(i + 1) % corners.length], z], wide, deep));
const mirrored = (half) => [...half, ...[...half].reverse().map(([x, y]) => [-x, y])];

const ring = (corners, z, deep, grow) => {
  const shape = new THREE.Shape(corners.map(([x, y]) => new THREE.Vector2(x, y))), hole = new THREE.Path();
  const mid = corners.reduce(([a, b], [x, y]) => [a + x / corners.length, b + y / corners.length], [0, 0]);
  corners.forEach(([x, y], i) => hole[i ? 'lineTo' : 'moveTo'](mid[0] + (x - mid[0]) * grow, mid[1] + (y - mid[1]) * grow));
  shape.holes.push(hole);
  return new THREE.ExtrudeGeometry(shape, { depth: deep, bevelSize: 0.004, bevelThickness: 0.004, bevelSegments: 1 }).translate(0, 0, z);
};

// One wide outlet in the middle: a carbon collar with two pipes behind a heat-tinted frame
function exhaust(y) {
  const collar = [[-0.2, 0], [-0.12, 0.075], [0.12, 0.075], [0.2, 0], [0.13, -0.075], [-0.13, -0.075]].map(([x, dy]) => [x, y + dy]);
  const parts = [['weave', ring(collar, TAIL - 0.1, 0.1, 0.84)], ['titan', ring(collar.map(([x, dy]) => [x * 0.83, y + (dy - y) * 0.83]), TAIL - 0.092, 0.08, 0.9)], ['black', sheet([...collar].reverse(), TAIL - 0.004)]];
  for (const side of [-1, 1]) {
    const pipe = new THREE.LatheGeometry([[0.042, 0], [0.043, 0.07], [0.046, 0.078], [0.04, 0.076], [0.037, 0.06], [0.036, 0]].map(([r, h]) => new THREE.Vector2(r, h)), 24);
    parts.push(['titan', pipe.rotateX(-Math.PI / 2).translate(side * 0.062, y, TAIL)]);
  }
  return parts;
}

// Slim lamps: three small lightning bolts in a row behind smoked glass, joined by a thin line
function lamp(side) {
  const parts = [], z = TAIL - 0.034, frame = [[0.4, 0.757], [0.9, 0.742], [0.91, 0.8], [0.86, 0.828], [0.36, 0.828]];
  parts.push(['lens', plate(flip(frame, side), 0.03).translate(0, 0, TAIL - 0.03)]);
  for (let i = 0; i < 3; i++) {
    const x = 0.46 + i * 0.15, at = [[x + 0.055, 0.819], [x + 0.012, 0.788], [x + 0.052, 0.788], [x + 0.008, 0.757]];
    for (let k = 0; k < 3; k++) parts.push(['tail', bar([side * at[k][0], at[k][1], z], [side * at[k + 1][0], at[k + 1][1], z], 0.01, 0.011)]);
    parts.push(['tail', bar([side * (x + 0.06), 0.788, z], [side * (x + 0.142), 0.788, z], 0.008, 0.0045)]);
  }
  parts.push(...outline(flip(frame, side), TAIL - 0.032, 0.01, 0.006).map((g) => ['black', g]));
  return parts;
}

function half(side) {
  const parts = lamp(side), s = (x) => side * x;
  // Honeycomb under the lamp in a black frame, with a carbon blade across it
  const vent = [[0.4, 0.6], [0.88, 0.608], [0.9, 0.725], [0.45, 0.74]];
  parts.push(['mesh', sheet(flip(vent, side), TAIL - 0.02)], ...outline(flip(vent, side), TAIL - 0.026, 0.016, 0.012).map((g) => ['black', g]));
  parts.push(['weave', bar([s(0.52), 0.655, TAIL - 0.032], [s(0.89), 0.675, TAIL - 0.032], 0.03, 0.01)]);
  // The bumper in paint, with a second outlet in its corner, its reflector and parking sensors
  parts.push(['paint', plate(flip([[0, 0.525], [0.5, 0.525], [0.92, 0.5], [0.94, 0.575], [0.9, 0.592], [0.36, 0.585], [0, 0.585]], side), 0.07).translate(0, 0, TAIL - 0.062)]);
  parts.push(['paint', plate(flip([[0.86, 0.34], [0.95, 0.36], [0.94, 0.51], [0.88, 0.51]], side), 0.06).translate(0, 0, TAIL - 0.05)]);
  const corner = [[0.56, 0.41], [0.86, 0.36], [0.89, 0.49], [0.63, 0.505]];
  parts.push(['mesh', sheet(flip(corner, side), TAIL - 0.02)], ...outline(flip(corner, side), TAIL - 0.028, 0.014, 0.01).map((g) => ['black', g]));
  parts.push(['reflector', bar([s(0.7), 0.392, TAIL - 0.034], [s(0.85), 0.368, TAIL - 0.034], 0.008, 0.016)]);
  for (const x of [0.3, 0.72]) parts.push(['black', new THREE.CylinderGeometry(0.011, 0.011, 0.006, 14).rotateX(Math.PI / 2).translate(s(x), 0.556, TAIL - 0.064)]);
  // The diffuser: a wing-shaped lip, tall fins that lean outwards and a side plate
  parts.push(['weave', bar([0, 0.492, TAIL - 0.05], [s(0.5), 0.492, TAIL - 0.05], 0.09, 0.022)], ['weave', bar([s(0.5), 0.492, TAIL - 0.05], [s(0.93), 0.315, TAIL - 0.02], 0.12, 0.022)]);
  for (const [i, x] of [0.27, 0.42, 0.57, 0.72].entries()) {
    parts.push(['weave', plate([[-0.05, 0.11], [0.34, 0.15], [0.3, 0.3], [0.02, 0.4 - i * 0.02], [-0.05, 0.3 - i * 0.015]], 0.016).rotateY(-Math.PI / 2).rotateZ(side * 0.12).translate(s(x + 0.03), 0, TAIL - 0.02)]);
    parts.push(['chrome', bolt(s(x), 0.455 - i * 0.025, TAIL - 0.058)]);
  }
  parts.push(['weave', bar([s(0.24), 0.33, TAIL - 0.04], [s(0.8), 0.27, TAIL - 0.03], 0.06, 0.012)]);
  // Slits over the wheel, and the filler cap on one side
  for (let i = 0; i < 4; i++) { const z = -1.2 - i * 0.075; parts.push(['black', bar([s(0.76), skin(0.76, z) + 0.003, z], [s(0.86), skin(0.86, z - 0.05) + 0.003, z - 0.05], 0.022, 0.008)]); }
  if (side > 0) {
    const y = skin(0.78, -0.86);
    parts.push(['black', new THREE.CylinderGeometry(0.062, 0.062, 0.008, 28).translate(0.78, y, -0.86)], ['weave', new THREE.CylinderGeometry(0.054, 0.054, 0.014, 28).translate(0.78, y, -0.86)]);
  }
  return parts;
}

// The engine under four steps of smoked glass in a black frame
function engine() {
  const parts = [], height = (z) => cabinLines(z)[5][1], edge = (z) => cabinLines(z)[4][0], along = (x, off, from, to) => [[x, height(from) + off, from], [x, height(to) + off, to]];
  for (const side of [-1, 1]) {
    parts.push(['cover', bar(...along(side * 0.13, -0.008, -0.95, -1.7), 0.1, 0.02)]);
    for (let i = 0; i < 3; i++) parts.push(['alloy', bar(...along(side * (0.1 + i * 0.03), 0.005, -0.98, -1.67), 0.006, 0.006)]);
    for (let z = -0.82; z > -1.78; z -= 0.12) parts.push(['black', bar([side * edge(z), height(z) + 0.004, z], [side * edge(z - 0.12), height(z - 0.12) + 0.004, z - 0.12], 0.03, 0.04)]);
  }
  for (let i = 0; i < 4; i++) {
    const z = -0.95 - i * 0.215, wide = edge(z) * 1.96;
    parts.push(['louvre', box(wide, 0.01, 0.19, 0, height(z) + 0.026, z, 0.05)], ['black', box(wide, 0.016, 0.016, 0, height(z) + 0.02, z - 0.098)]);
  }
  parts.push(['black', box(edge(-0.82) * 2, 0.03, 0.03, 0, height(-0.82) + 0.006, -0.82)], ['black', box(edge(-1.8) * 2, 0.03, 0.03, 0, height(-1.8) + 0.006, -1.8)]);
  return parts;
}

// The back of the car as [material name, geometry] pairs
function rearParts() {
  const parts = [...half(-1), ...half(1), ...engine(), ...exhaust(0.375)];
  // A black panel from side to side, the plate's recess with its lamp, and a small lip on the deck
  parts.push(['black', plate(mirrored([[0.92, 0.585], [0.93, 0.8], [0.86, 0.845]]), 0.02).translate(0, 0, TAIL - 0.018)]);
  parts.push(['black', plate(mirrored([[0.24, 0.585], [0.3, 0.745]]), 0.03).translate(0, 0, TAIL - 0.032)], ['black', box(0.36, 0.014, 0.02, 0, 0.752, TAIL - 0.04)]);
  parts.push(['weave', box(1.6, 0.02, 0.46, 0, 0.25, -2.14, 0.3)], ['weave', box(1.7, 0.018, 0.09, 0, 0.893, TAIL + 0.02, 0.16)]);
  return parts;
}

export { rearParts };
