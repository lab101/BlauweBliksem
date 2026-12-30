import * as THREE from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// What hangs on the walls. x: along the wall, y: up, z: out over the street. part: 0 its own colour, 1 the colour of
// this one, 1.25 the same on a thin bar, 2 that colour with slats, 3 glass
const PLAIN = 0, TINTED = 1, BAR = 1.25, SLATS = 2, GLASS = 3;

function builder() {
  const list = [];
  const add = (geometry, part, hex = 0xffffff) => {
    const g = geometry.index ? geometry.toNonIndexed() : geometry, { count } = g.attributes.position, color = new THREE.Color(hex), colors = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) color.toArray(colors, i * 3);
    g.deleteAttribute('uv');
    g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    g.setAttribute('part', new THREE.BufferAttribute(new Float32Array(count).fill(part), 1));
    list.push(g);
  };
  const box = (x0, x1, y0, y1, z0, z1, part, hex) => add(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), part, hex);
  return { add, box, done: () => mergeGeometries(list) };
}

function ac() {
  const { box, add, done } = builder();
  box(-0.33, 0.33, 0.04, 0.44, -0.1, 0.36, TINTED);
  add(new THREE.PlaneGeometry(0.56, 0.31).translate(0, 0.24, 0.363), SLATS);
  for (const side of [-1, 1]) {
    add(new THREE.PlaneGeometry(0.26, 0.26).rotateY(side * Math.PI / 2).translate(side * 0.333, 0.24, 0.18), SLATS);
    // The bracket under it
    box(side * 0.24 - 0.012, side * 0.24 + 0.012, 0.01, 0.04, -0.02, 0.38, PLAIN, 0x3a3d40);
    add(new THREE.BoxGeometry(0.02, 0.02, 0.44).rotateX(-0.75).translate(side * 0.24, -0.13, 0.16), PLAIN, 0x3a3d40);
    // Panels beside it in the window
    box(side * 0.33, side * 0.62, 0.04, 0.44, -0.12, -0.07, PLAIN, 0xcfcabd);
  }
  return done();
}

const DEEP = 1.05; // m a balcony reaches out
function rail() {
  const { box, add, done } = builder(), high = 1.05, bar = 0.011;
  box(-0.5, 0.5, -0.14, 0, 0, DEEP, PLAIN, 0xb9b0a0);
  box(-0.49, 0.49, -0.2, -0.14, 0, DEEP - 0.06, PLAIN, 0x8f8779);
  for (const y of [0.1, high]) {
    box(-0.49, 0.49, y - 0.02, y + 0.02, DEEP - 0.07, DEEP - 0.03, TINTED);
    for (const side of [-1, 1]) box(side * 0.482 - 0.008, side * 0.482 + 0.008, y - 0.02, y + 0.02, 0, DEEP - 0.05, TINTED);
  }
  const bars = (x, z, thin) => add(new THREE.CylinderGeometry(bar, bar, high - 0.1, 4, 1, true).scale(thin, 1, 1).translate(x, (high + 0.1) / 2, z), BAR);
  for (let i = 0; i <= 14; i++) bars(-0.48 + i * 0.96 / 14, DEEP - 0.05, 0.45);
  for (const side of [-1, 1]) for (let i = 1; i < 7; i++) bars(side * 0.482, i * (DEEP - 0.05) / 7, 0.45);
  return done();
}

function glass() {
  const { box, done } = builder(), deep = 1.35;
  box(-0.5, 0.5, -0.16, 0, 0, deep, PLAIN, 0xd2d3d1);
  box(-0.495, 0.495, 0.05, 1.02, deep - 0.06, deep - 0.04, GLASS);
  for (const side of [-1, 1]) box(side * 0.492 - 0.003, side * 0.492 + 0.003, 0.05, 1.02, 0.02, deep - 0.05, GLASS);
  box(-0.5, 0.5, 1.02, 1.07, deep - 0.08, deep - 0.02, TINTED);
  for (const side of [-1, 1]) box(side * 0.492 - 0.007, side * 0.492 + 0.007, 1.02, 1.07, 0, deep - 0.05, TINTED);
  return done();
}

function flowers() {
  const { box, add, done } = builder();
  box(-0.45, 0.45, -0.02, 0.17, 0.05, 0.25, PLAIN, 0x7a4a34);
  for (let i = 0; i < 7; i++) {
    const x = -0.39 + i * 0.13, up = 0.2 + (i * 37 % 5) * 0.014;
    add(new THREE.IcosahedronGeometry(0.1, 0).rotateY(i * 1.7).translate(x, up, 0.15 + (i % 2) * 0.05), PLAIN, i % 3 ? 0x3e6b2d : 0x557f33);
    add(new THREE.OctahedronGeometry(0.042).rotateZ(i).translate(x + 0.04, up + 0.1, 0.2), TINTED);
    add(new THREE.OctahedronGeometry(0.038).rotateX(i).translate(x - 0.03, up + 0.02, 0.27), TINTED);
    if (i % 2) add(new THREE.IcosahedronGeometry(0.07, 0).scale(1, 1.6, 0.7).translate(x, 0.08, 0.28), PLAIN, 0x4b7a30);
  }
  return done();
}

function dish() {
  const { box, add, done } = builder();
  add(new THREE.SphereGeometry(0.42, 12, 3, 0, Math.PI * 2, 0, 0.72).rotateX(-Math.PI / 2 + 0.55).translate(0, 0.32, 0.12), TINTED);
  add(new THREE.CylinderGeometry(0.012, 0.012, 0.42, 5).rotateX(1.15).translate(0, 0.16, 0.42), PLAIN, 0x6d7073);
  box(-0.03, 0.03, 0.2, 0.28, 0.56, 0.64, PLAIN, 0x55585b);
  box(-0.025, 0.025, 0, 0.3, 0, 0.12, PLAIN, 0x6d7073);
  return done();
}

function wash() {
  const { add, done } = builder(), z = DEEP - 0.05;
  const cloth = (x, w, front, back, part, hex) => {
    for (const [out, long] of [[0.03, front], [-0.03, back]]) add(new THREE.PlaneGeometry(w, long).rotateX(out > 0 ? -0.05 : 0.05).translate(x, 1.075 - long / 2, z + out * 1.4), part, hex);
    add(new THREE.PlaneGeometry(w, 0.09).rotateX(-Math.PI / 2).translate(x, 1.076, z), part, hex);
  };
  cloth(-0.55, 0.5, 0.72, 0.4, TINTED);
  cloth(0.02, 0.36, 0.5, 0.3, PLAIN, 0xe9e6df);
  cloth(0.5, 0.42, 0.62, 0.42, PLAIN, 0x6d8fae);
  return done();
}

function flag() {
  const { add, done } = builder(), long = 2.3, tilt = 0.62, dz = Math.cos(tilt), dy = Math.sin(tilt);
  add(new THREE.CylinderGeometry(0.022, 0.03, long, 6).rotateX(Math.PI / 2 - tilt).translate(0, dy * long / 2, dz * long / 2), PLAIN, 0xd9d4c6);
  add(new THREE.SphereGeometry(0.05, 6, 4).translate(0, dy * long, dz * long), PLAIN, 0xd8ab3c);
  // Hanging from the pole: along runs down it from the tip, down is towards the street
  const ROWS = 13, COLUMNS = 8, high = 1.0, wide = 1.7;
  const at = (c, r) => {
    const along = 1 - c / COLUMNS, fall = r / ROWS, out = long - 0.08 - fall * 0.05 - c / COLUMNS * wide * 0.62;
    return [Math.sin(c * 1.5 + r * 0.12) * 0.09 * (0.35 + fall), dy * out - fall * high - (1 - along) * 0.12 * fall, dz * out];
  };
  const quad = (a, b, c, d, hex) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([...a, ...b, ...c, ...a, ...c, ...d], 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(new Array(12).fill(0), 2));
    g.computeVertexNormals();
    add(g, PLAIN, hex);
  };
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLUMNS; c++) quad(at(c, r), at(c, r + 1), at(c + 1, r + 1), at(c + 1, r), c < 3 && r < 7 ? 0x26356e : r % 2 ? 0xf0ede6 : 0xb0202e);
  return done();
}

const FACADE_SHAPES = { ac, rail, glass, flowers, dish, wash, flag };

export { FACADE_SHAPES };
