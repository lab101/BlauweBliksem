import * as THREE from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { bar, blob, paint } from './motorcycle-model.js';

// A hot dog cart in metres on y = 0: people order at its +x side, whoever sells stands at -x, the umbrella over both
const CART = { hx: 0.5, hz: 1.0, top: 1.0, pan: [0.05, -0.3] }; // half sizes, how high its counter is, where it steams
const STEEL = 0xced4d6, DARK = 0x24272b, RUBBER = 0x17181b;
const LOOKS = [
  { name: 'TOP DOG', line: 'HOT DOGS  ·  PRETZELS', cloth: [0xf2bd2c, 0x1f56b0], sign: '#1d4c9e', ink: '#ffd84a', cool: 0x1f56b0 },
  { name: 'MUSTARD KING', line: 'FRANKS  ·  COLD DRINKS', cloth: [0xc9202c, 0xf5efe0], sign: '#b81c28', ink: '#fff2cf', cool: 0xc9202c }
];
const box = (w, h, d, x, y, z, hex) => paint(new THREE.BoxGeometry(w, h, d).translate(x, y + h / 2, z), hex);
const can = (r, h, x, y, z, hex, low = r, n = 16) => paint(new THREE.CylinderGeometry(r, low, h, n).translate(x, y + h / 2, z), hex);
const hoop = (r, tube, hex, n = 28) => paint(new THREE.TorusGeometry(r, tube, 8, n).rotateY(Math.PI / 2), hex);

function steelwork() {
  const parts = [box(0.8, 0.58, 1.74, 0, 0.4, 0, STEEL), box(0.96, 0.035, 1.9, 0, 0.965, 0, 0xe4e8e8), box(0.24, 0.025, 1.3, 0.58, 0.9, 0.1, 0xe4e8e8), box(0.7, 0.05, 1.6, 0, 0.35, 0, 0x7d858a)];
  // Pressed panels, and the doors on the side of the seller
  for (const z of [-0.58, 0, 0.58]) parts.push(box(0.012, 0.46, 0.5, -0.403, 0.46, z, 0xb7bfc2), box(0.03, 0.02, 0.16, -0.42, 0.82, z, DARK));
  for (const x of [-0.402, 0.402]) for (const y of [0.42, 0.95]) parts.push(box(0.012, 0.02, 1.74, x, y, 0, 0xeef1f1));
  for (const z of [0.28, 0.72]) parts.push(bar([0.44, 0.7, z], [0.68, 0.9, z], 0.01, STEEL));
  // Three pans, one with its lid half open
  for (const [z, d] of [[-0.56, 0.34], [-0.14, 0.42], [0.28, 0.34]]) parts.push(box(0.56, 0.03, d + 0.05, -0.05, 1.0, z, 0xeef1f1), box(0.5, 0.012, d, -0.05, 1.025, z, 0x6d5a45));
  parts.push(paint(new THREE.BoxGeometry(0.56, 0.03, 0.36).translate(0, 0, 0.18).rotateX(-0.95).translate(-0.05, 1.05, -0.36), 0xe4e8e8), box(0.56, 0.035, 0.38, -0.05, 1.03, 0.28, 0xe4e8e8), bar([-0.12, 1.09, 0.28], [0.02, 1.09, 0.28], 0.012, DARK));
  // Handles to push it, wheels' axle, feet, and the pole
  for (const x of [-0.34, 0.34]) parts.push(bar([x, 0.9, -0.87], [x, 1.0, -1.12], 0.014, STEEL), bar([x, 0.36, 0.72], [x, 0, 0.72], 0.018, STEEL));
  parts.push(bar([-0.36, 1.0, -1.12], [0.36, 1.0, -1.12], 0.017, DARK), bar([-0.46, 0.28, -0.3], [0.46, 0.28, -0.3], 0.018, DARK), bar([0, 0.95, 0.56], [0, 2.52, 0.56], 0.019, 0xe4e8e8));
  // A rack with pretzels
  for (const x of [-0.2, 0.2]) parts.push(bar([x, 1, 0.84], [x, 1.62, 0.84], 0.008, STEEL));
  for (const y of [1.22, 1.42, 1.62]) parts.push(bar([-0.26, y, 0.84], [0.26, y, 0.84], 0.007, STEEL));
  return mergeGeometries(parts);
}

function trimmings({ cloth, cool }) {
  const parts = [];
  for (const x of [-0.46, 0.46]) {
    parts.push(hoop(0.27, 0.026, RUBBER).translate(x, 0.29, -0.3), hoop(0.235, 0.012, 0xc9202c).translate(x, 0.29, -0.3), paint(new THREE.CylinderGeometry(0.045, 0.045, 0.07, 14).rotateZ(Math.PI / 2).translate(x, 0.29, -0.3), 0xc9202c));
    for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI, y = Math.sin(a) * 0.235, z = Math.cos(a) * 0.235; parts.push(bar([x, 0.29 - y, -0.3 - z], [x, 0.29 + y, -0.3 + z], 0.007, 0xc9202c)); }
  }
  // Sausages, buns, onions; sauces, napkins and cans of drink
  for (let i = 0; i < 9; i++) parts.push(paint(new THREE.CapsuleGeometry(0.018, 0.17, 4, 8).rotateZ(Math.PI / 2).translate(-0.17 + (i % 2) * 0.22, 1.045 + (i % 3 === 2 ? 0.012 : 0), -0.3 + i * 0.038), i % 3 ? 0xa8401f : 0x8e3219));
  for (let i = 0; i < 6; i++) parts.push(blob(0.045, [2.1, 0.75, 0.9], [-0.17 + (i % 2) * 0.22, 1.055, -0.66 + Math.floor(i / 2) * 0.085], 0xdda55c));
  for (const [z, hex] of [[0.02, 0xc4161c], [0.11, 0xf4c21c], [0.2, 0x4f8a2b]]) parts.push(can(0.032, 0.15, 0.36, 1.0, z, hex, 0.036), can(0.006, 0.05, 0.36, 1.15, z, hex, 0.018, 10));
  parts.push(box(0.12, 0.13, 0.16, 0.36, 1.0, 0.4, DARK), box(0.1, 0.05, 0.13, 0.36, 1.13, 0.4, 0xffffff));
  for (let i = 0; i < 8; i++) { const hex = [0xc4161c, 0x2f8f4a, 0xf08a1c, 0x2456b8][i % 4], x = -0.34 + (i % 4) * 0.08, z = 0.6 + Math.floor(i / 4) * 0.08; parts.push(can(0.033, 0.115, x, 1.0, z, hex), can(0.03, 0.006, x, 1.115, z, STEEL)); }
  for (let i = 0; i < 9; i++) {
    const x = -0.17 + (i % 3) * 0.17, y = 1.56 - Math.floor(i / 3) * 0.2;
    parts.push(paint(new THREE.TorusGeometry(0.052, 0.015, 7, 18).scale(1.25, 1, 1).translate(x, y, 0.84), 0x9a5520), bar([x - 0.045, y - 0.035, 0.845], [x + 0.03, y + 0.045, 0.85], 0.012, 0xa9622a), bar([x + 0.045, y - 0.035, 0.845], [x - 0.03, y + 0.045, 0.85], 0.012, 0xa9622a));
  }
  // The cool box hangs at the end
  parts.push(box(0.6, 0.34, 0.24, 0, 0.44, 0.99, cool), box(0.63, 0.06, 0.27, 0, 0.78, 0.99, 0xf4f4f0), bar([-0.1, 0.86, 0.99], [0.1, 0.86, 0.99], 0.012, DARK));
  // The umbrella: eight cloths with a scalloped edge
  const R = 1.22, N = 8, STEPS = 6, at = (i, k, up) => { const a = (i + k / STEPS) / N * Math.PI * 2, r = R * (1 - 0.045 * Math.sin(k / STEPS * Math.PI)); return [Math.cos(a) * r, 2.18 + up, Math.sin(a) * r + 0.56]; };
  for (let i = 0; i < N; i++) {
    const points = [], hex = cloth[i % 2], side = cloth[(i + 1) % 2];
    const face = (...corners) => points.push(...corners.flat());
    const half = (p) => [p[0] * 0.52, 2.45, (p[2] - 0.56) * 0.52 + 0.56], edge = [];
    for (let k = 0; k < STEPS; k++) {
      const a = at(i, k, 0), b = at(i, k + 1, 0), a2 = half(a), b2 = half(b), top = [0, 2.56, 0.56];
      face(top, b2, a2, a2, b2, a, b2, b, a);
      const low = (j) => -0.1 - 0.06 * Math.sin(((j / STEPS * 2) % 1) * Math.PI), c = at(i, k, low(k)), d = at(i, k + 1, low(k + 1));
      edge.push(...[a, b, c, b, d, c].flat());
    }
    for (const [list, colour] of [[points, hex], [edge, side]]) {
      const cloths = new THREE.BufferGeometry();
      cloths.setAttribute('position', new THREE.Float32BufferAttribute(list, 3));
      cloths.computeVertexNormals();
      parts.push(paint(cloths, colour));
    }
    const rib = at(i, 0, 0);
    parts.push(bar([0, 2.53, 0.56], half(rib), 0.006, STEEL), bar(half(rib), rib, 0.006, STEEL));
  }
  parts.push(blob(0.035, [1, 1.3, 1], [0, 2.6, 0.56], cloth[0]));
  return mergeGeometries(parts);
}

function boards({ name, line, sign, ink }) {
  const canvas = document.createElement('canvas'), c = canvas.getContext('2d');
  canvas.width = 1024;
  canvas.height = 384;
  c.fillStyle = sign;
  c.fillRect(0, 0, 1024, 384);
  c.strokeStyle = c.fillStyle = ink;
  c.lineWidth = 8;
  c.strokeRect(14, 14, 996, 356);
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.font = '900 118px "Arial Black", Arial, sans-serif';
  c.fillText(name, 512, 104, 920);
  c.font = '700 50px Arial, sans-serif';
  c.fillText(line, 512, 204, 900);
  const pill = (x, y, w, h, hex) => { c.fillStyle = hex; c.beginPath(); c.roundRect(x, y, w, h, h / 2); c.fill(); };
  pill(362, 252, 300, 88, '#dda55c');
  pill(340, 270, 344, 46, '#a8401f');
  c.strokeStyle = '#f6cf3a';
  c.lineWidth = 9;
  c.beginPath();
  for (let x = 362; x <= 662; x += 6) c.lineTo(x, 292 + Math.sin(x * 0.11) * 10);
  c.stroke();
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  const front = new THREE.PlaneGeometry(1.36, 0.51).rotateY(Math.PI / 2).translate(0.415, 0.66, 0.06), end = new THREE.PlaneGeometry(0.72, 0.27).rotateY(Math.PI).translate(0, 0.72, -0.875);
  return { geometry: mergeGeometries([front, end]), map };
}

function createHotDogCartParts(look) {
  const { geometry, map } = boards(LOOKS[look]);
  return [
    { geometry: steelwork(), material: new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.34, metalness: 0.7 }) },
    { geometry: trimmings(LOOKS[look]), material: new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.7, side: THREE.DoubleSide }) },
    { geometry, material: new THREE.MeshStandardNodeMaterial({ map, roughness: 0.6 }), castShadow: false }
  ];
}

export { CART, LOOKS, createHotDogCartParts };
