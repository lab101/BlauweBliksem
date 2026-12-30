import * as THREE from 'three/webgpu';
import { attribute, vertexColor } from 'three/tsl';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { bar, blob, paint } from './motorcycle-model.js';
import { pizzaBox, pizzaSlice } from './pizza-model.js';

const WIDTH = 7.2, DEPTH = 1, TALL = 4.4; // m
const RED = 0xd8262c, CREAM = 0xfff1d6, GREEN = 0x1c7a40, WARM = 0xffc27a, WOOD = 0x6b3f22, DARK = 0x201612;

const box = (w, h, d, x, y, z, hex, glow) => paint(new THREE.BoxGeometry(w, h, d).translate(x, y, z), hex, glow);

// The front of a pizza place, facing +z with its back against a building
function storeGeometry() {
  const front = DEPTH;
  const parts = [
    box(WIDTH, 0.7, DEPTH, 0, 0.35, DEPTH / 2, GREEN), box(WIDTH, TALL - 2.9, DEPTH, 0, (TALL + 2.9) / 2, DEPTH / 2, GREEN),
    box(WIDTH + 0.2, 0.16, DEPTH + 0.2, 0, TALL, DEPTH / 2, CREAM),
    // Inside: a lit back wall, the counter and the oven
    box(WIDTH, 2.4, 0.06, 0, 1.8, 0.1, WARM, 0.55), box(4.3, 0.12, 0.42, -1.1, 1.08, 0.6, WOOD, 0.1), box(4.3, 0.4, 0.36, -1.1, 0.85, 0.6, CREAM, 0.15),
    paint(new THREE.CylinderGeometry(0.95, 0.95, 0.3, 24, 1, false, -Math.PI / 2, Math.PI).rotateX(-Math.PI / 2).rotateZ(0).translate(-1.9, 1.15, 0.2), 0xa8482c, 0.25),
    paint(new THREE.CircleGeometry(0.55, 20, 0, Math.PI).translate(-1.9, 1.3, 0.37), 0xff7a1c, 1.6),
    paint(new THREE.CircleGeometry(0.33, 16, 0, Math.PI).translate(-1.9, 1.3, 0.38), 0xffd84a, 2),
    // The door
    box(1.15, 2.3, 0.08, 2.5, 1.85, front - 0.12, RED), box(0.8, 1.25, 0.1, 2.5, 2.15, front - 0.1, WARM, 0.5), box(0.05, 0.4, 0.12, 2.04, 1.75, front - 0.05, 0xe8d9a0),
    box(1.5, 0.12, 0.5, 2.5, 0.06, front + 0.2, 0x8a8d92),
    // A menu board and boxes on the counter
    box(1.3, 0.85, 0.05, 0.55, 2.2, 0.16, DARK), box(0.9, 0.05, 0.06, 0.55, 2.42, 0.17, CREAM, 0.6), box(0.7, 0.04, 0.06, 0.5, 2.24, 0.17, CREAM, 0.6), box(0.8, 0.04, 0.06, 0.55, 2.08, 0.17, CREAM, 0.6)
  ];
  for (let i = 0; i < 4; i++) parts.push(pizzaBox().rotateY(i * 0.13).translate(0.4, 1.19 + i * 0.08, 0.62));
  for (const x of [-WIDTH / 2 + 0.12, 1.55, WIDTH / 2 - 0.12]) parts.push(box(0.24, 2.4, 0.2, x, 1.8, front - 0.1, CREAM));
  for (const x of [-2.35, -0.6]) parts.push(box(0.07, 2.2, 0.07, x, 1.8, front - 0.08, CREAM));
  parts.push(box(WIDTH, 0.12, 0.24, 0, 0.74, front - 0.02, CREAM));
  // A striped awning with a scalloped edge
  const stripes = 12, step = (WIDTH + 0.2) / stripes;
  for (let i = 0; i < stripes; i++) {
    const x = (i - (stripes - 1) / 2) * step, hex = i % 2 ? CREAM : RED;
    parts.push(paint(new THREE.BoxGeometry(step, 0.05, 1.25).rotateX(0.42).translate(x, 2.92, front + 0.5), hex, 0.05));
    parts.push(paint(new THREE.CylinderGeometry(step / 2, step / 2, 0.04, 14, 1, false, -Math.PI / 2, Math.PI).rotateX(Math.PI / 2).translate(x, 2.66, front + 1.07), hex, 0.05));
  }
  // Lamps over the sign, two small trees at the door
  for (const x of [-2.4, 0, 2.4]) parts.push(bar([x, TALL + 0.05, front], [x, TALL + 0.35, front + 0.5], 0.025, DARK), blob(0.12, [1, 0.7, 1], [x, TALL + 0.3, front + 0.55], 0xfff0c8, 1.8));
  for (const x of [1.72, 3.32]) parts.push(paint(new THREE.CylinderGeometry(0.19, 0.15, 0.36, 12).translate(x, 0.18, front + 0.25), RED), blob(0.25, [1, 1.7, 1], [x, 0.76, front + 0.25], 0x2c7a35));
  return mergeGeometries(parts);
}

const signGeometry = () => new THREE.PlaneGeometry(WIDTH - 0.5, 1.05).translate(0, 3.68, DEPTH + 0.02);

function signTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 160;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#d8262c';
  ctx.fillRect(0, 0, 1024, 160);
  ctx.strokeStyle = '#fff1d6';
  ctx.lineWidth = 8;
  ctx.strokeRect(12, 12, 1000, 136);
  ctx.font = 'italic 900 112px Inter, Arial, sans-serif';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#fff1d6';
  ctx.textAlign = 'right';
  ctx.fillText('PIZZA', 420, 86);
  ctx.textAlign = 'left';
  ctx.fillText('BLIKSEM', 530, 86);
  ctx.fillStyle = '#ffc81f';
  ctx.translate(476, 80);
  ctx.scale(5.4, 5.4);
  ctx.beginPath();
  [[1.8, -9.5], [-6.5, 1.6], [-0.8, 1.6], [-2.6, 9.5], [7.2, -2.4], [0.8, -2.4]].forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.fill();
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  return map;
}

function paintedMaterial() {
  const material = new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.6, side: THREE.DoubleSide });
  material.emissiveNode = vertexColor().rgb.mul(attribute('glow', 'float'));
  return material;
}

// The slice that turns above the store
const giantSlice = () => pizzaSlice(2, 0.3).translate(0, 0, 0);

export { storeGeometry, signGeometry, signTexture, paintedMaterial, giantSlice, WIDTH, DEPTH, TALL };
