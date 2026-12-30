import * as THREE from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { bar } from './supercar-shapes.js';
import { LAMP, box, createFleetMaterial, disc, label, lettering, part, slab } from './fleet-shapes.js';

// The van of Speedy Snail Parcels: a tall step van of its own, nose to +z, its open doorway on the kerb side (-x)
const PARCEL_VAN = { wheelX: 0.84, wheelZ: 1.85, wheelRadius: 0.4, zFront: 3.02, zRear: -3.05, halfWidth: [[0, 0.98]], archFlare: 0, headlight: [0.7, 0.92] };
const DOORWAY = { z: 0.92, step: 0.5 }; // where the driver gets out, and how high the floor is
const HALF = 0.98, ARCH = 0.5;
const MINT = 0x8fd6bd, PLUM = 0x43214f, DARK = 0x17181b, RUBBER = 0x0c0c0d, STEEL = 0x9aa0a4, GLASS = 0x0d1317;
const SHEET = 1024;

function snail(c, x, y, size, body, shell, line) {
  c.save();
  c.translate(x, y);
  c.scale(size, size);
  c.lineCap = c.lineJoin = 'round';
  c.strokeStyle = line;
  c.lineWidth = 0.05;
  // Speed lines, foot and head, feelers
  for (const [from, to, h] of [[-1.55, -0.95, -0.35], [-1.75, -0.9, 0], [-1.5, -0.95, 0.35]]) { c.beginPath(); c.moveTo(from, h); c.lineTo(to, h); c.stroke(); }
  c.fillStyle = body;
  c.beginPath();
  c.moveTo(-0.85, 0.6);
  c.quadraticCurveTo(0, 0.42, 0.55, 0.35);
  c.quadraticCurveTo(0.62, -0.35, 1.0, -0.38);
  c.quadraticCurveTo(1.38, -0.3, 1.2, 0.2);
  c.quadraticCurveTo(1.05, 0.62, 0.6, 0.62);
  c.closePath();
  c.fill();
  c.lineWidth = 0.075;
  c.strokeStyle = body;
  for (const a of [0.98, 1.2]) { c.beginPath(); c.moveTo(a, -0.32); c.lineTo(a + 0.1, -0.72); c.stroke(); c.beginPath(); c.arc(a + 0.1, -0.76, 0.075, 0, 7); c.fill(); }
  // The shell is a parcel's string wound up
  c.fillStyle = shell;
  c.beginPath();
  c.arc(-0.12, -0.1, 0.66, 0, 7);
  c.fill();
  c.strokeStyle = line;
  c.lineWidth = 0.1;
  c.beginPath();
  for (let i = 0; i <= 60; i++) { const a = i / 60 * Math.PI * 4.4, r = 0.07 + i / 60 * 0.5; c[i ? 'lineTo' : 'moveTo'](-0.12 + Math.cos(a) * r, -0.1 + Math.sin(a) * r); }
  c.stroke();
  c.fillStyle = '#ffffff';
  c.beginPath();
  c.arc(1.08, -0.12, 0.09, 0, 7);
  c.fill();
  c.fillStyle = line;
  c.beginPath();
  c.arc(1.11, -0.12, 0.045, 0, 7);
  c.fill();
  c.restore();
}

// The side on the upper half (3.7 x 1.85 m), the back door on the lower left, a small emblem on the lower right
function print(c) {
  const plum = '#43214f', cream = '#fff3df', orange = '#ff8a3c';
  c.fillStyle = plum;
  c.beginPath();
  c.moveTo(0, 392);
  c.bezierCurveTo(300, 330, 620, 470, SHEET, 372);
  c.lineTo(SHEET, 512);
  c.lineTo(0, 512);
  c.fill();
  c.strokeStyle = orange;
  c.lineWidth = 12;
  c.beginPath();
  c.moveTo(0, 376);
  c.bezierCurveTo(300, 314, 620, 454, SHEET, 356);
  c.stroke();
  snail(c, 215, 200, 118, cream, orange, plum);
  c.fillStyle = plum;
  c.textAlign = 'left';
  c.font = 'italic 900 118px Inter, Arial, sans-serif';
  c.fillText('Speedy', 410, 152, 560);
  c.fillText('Snail', 410, 262, 560);
  c.font = '800 38px Inter, Arial, sans-serif';
  c.fillText('PARCELS', 740, 258, 250);
  c.fillStyle = cream;
  c.font = 'italic 700 40px Inter, Arial, sans-serif';
  c.fillText('slow food, fast parcels', 90, 470, 700);
  c.save();
  c.translate(0, 512);
  snail(c, 250, 170, 100, cream, orange, plum);
  c.fillStyle = plum;
  c.textAlign = 'center';
  c.font = 'italic 900 72px Inter, Arial, sans-serif';
  c.fillText('Speedy Snail', 256, 350, 480);
  c.font = '700 30px Inter, Arial, sans-serif';
  c.fillText('I brake for doorbells', 256, 400, 460);
  c.restore();
  c.fillStyle = cream;
  c.beginPath();
  c.arc(768, 768, 200, 0, 7);
  c.fill();
  snail(c, 752, 780, 118, plum, orange, plum);
}

// The outline from the side as [z, y], with the wheel arches cut out
function outline() {
  const s = new THREE.Shape();
  s.moveTo(-3, 0.5);
  s.lineTo(-PARCEL_VAN.wheelZ - ARCH, 0.5);
  s.absarc(-PARCEL_VAN.wheelZ, 0.42, ARCH, Math.PI, 0, true);
  s.lineTo(PARCEL_VAN.wheelZ - ARCH, 0.5);
  s.absarc(PARCEL_VAN.wheelZ, 0.42, ARCH, Math.PI, 0, true);
  s.lineTo(2.9, 0.5);
  s.quadraticCurveTo(2.98, 0.85, 2.9, 1.12);
  s.quadraticCurveTo(2.82, 1.28, 2.58, 1.34);
  s.lineTo(2.2, 2.46);
  s.quadraticCurveTo(2.08, 2.76, 1.7, 2.8);
  s.lineTo(-2.8, 2.86);
  s.quadraticCurveTo(-3, 2.86, -3, 2.66);
  s.closePath();
  return s;
}

function parcelVanGeometry() {
  const parts = [];
  parts.push(part(slab(outline(), HALF, 0.07), MINT));
  parts.push(box(0, 0.62, 0, 1.3, 0.5, 5.6, RUBBER));
  // Windscreen in two halves, wipers, bonnet line
  const glass = (x) => part(new THREE.BoxGeometry(0.82, 1.02, 0.02).rotateX(-0.325).translate(x, 1.93, 2.455), GLASS, LAMP.glass);
  parts.push(glass(-0.43), glass(0.43));
  for (const x of [-0.62, 0.22]) parts.push(part(bar([x, 1.42, 2.65], [x + 0.42, 1.62, 2.585], 0.018, 0.014), DARK));
  // Face: bars, lamps with their indicators, bumper
  parts.push(box(0, 0.93, 2.99, 1.02, 0.34, 0.03, DARK));
  for (let i = 0; i < 4; i++) parts.push(box(0, 0.81 + i * 0.08, 3.01, 0.96, 0.022, 0.024, STEEL));
  parts.push(part(new THREE.PlaneGeometry(0.3, 0.3).translate(0, 0.94, 3.032), 0xffffff, LAMP.none, [0.545, 0.045, 0.41, 0.41]));
  for (const s of [-1, 1]) {
    const turn = s > 0 ? LAMP.left : LAMP.right;
    parts.push(disc(s * 0.7, 0.96, 2.99, 0.145, 0.05, STEEL), disc(s * 0.7, 0.96, 3.01, 0.12, 0.04, 0xf4f4ee, LAMP.head), box(s * 0.7, 0.74, 2.99, 0.26, 0.075, 0.05, 0xff9a1a, turn));
    // Mirrors, side indicator, rear lamps, one of the back doors with its handle
    parts.push(part(bar([s * 0.94, 1.5, 2.4], [s * 1.2, 1.62, 2.5], 0.025), DARK), box(s * 1.2, 1.82, 2.5, 0.07, 0.42, 0.22, DARK), box(s * (HALF + 0.03), 1.18, 2.45, 0.02, 0.06, 0.12, 0xff9a1a, turn));
    parts.push(box(s * 0.84, 1.08, -3.03, 0.15, 0.2, 0.04, 0xb01010, LAMP.brake), box(s * 0.84, 1.29, -3.03, 0.15, 0.17, 0.04, 0xff9a1a, turn), box(s * 0.84, 2.62, -3.03, 0.12, 0.06, 0.04, 0xff9a1a, turn), box(s * 0.84, 0.92, -3.03, 0.15, 0.08, 0.04, 0xe8e8e2));
    parts.push(box(s * 0.075, 1.5, -3.045, 0.025, 0.34, 0.03, STEEL));
    for (const y of [0.85, 1.7, 2.4]) parts.push(box(s * 0.74, y, -3.035, 0.12, 0.05, 0.02, STEEL));
    // Skirts and rub rails
    parts.push(box(s * (HALF + 0.028), 0.56, -0.35, 0.03, 0.12, 2.3, DARK));
  }
  parts.push(box(0, 1.6, -3.05, 0.012, 1.95, 0.012, DARK), box(0, 0.52, 3.0, 1.9, 0.16, 0.16, DARK), box(0, 0.5, -3.1, 1.9, 0.12, 0.26, DARK), box(0, 0.565, -3.12, 1.7, 0.01, 0.2, STEEL));
  for (let i = -2; i <= 2; i++) parts.push(box(i * 0.3, 2.83, 1.72, 0.1, 0.045, 0.06, 0xff9a1a, LAMP.marker));
  // The driver's window and door on the road side; the open doorway, its rail and its step on the kerb side
  const side = (x, y, z, h, d, tint, lamp) => box(x, y, z, 0.02, h, d, tint, lamp);
  const X = HALF + 0.024;
  parts.push(side(X, 1.88, 1.62, 0.78, 0.86, GLASS, LAMP.glass), side(-X, 1.88, 1.85, 0.78, 0.4, GLASS, LAMP.glass));
  for (const z of [1.15, 0.45]) parts.push(side(X - 0.004, 1.55, z, 1.9, 0.014, DARK));
  parts.push(side(-X, 1.5, DOORWAY.z, 1.98, 0.8, 0x050506));
  for (const z of [DOORWAY.z - 0.42, DOORWAY.z + 0.42]) parts.push(side(-X - 0.008, 1.5, z, 2.04, 0.04, STEEL));
  parts.push(side(-X - 0.008, 2.51, DOORWAY.z, 0.04, 0.88, STEEL), box(-HALF - 0.09, 0.4, DOORWAY.z, 0.2, 0.05, 0.72, STEEL), part(bar([-HALF - 0.07, 1.0, DOORWAY.z + 0.47], [-HALF - 0.07, 1.7, DOORWAY.z + 0.47], 0.03), 0xff8a3c));
  // Lettering: the load's sides and the back
  parts.push(label(3.2, 1.6, X, 1.76, -1.25, Math.PI / 2, [0, 0.5, 1, 0.5], MINT), label(3.2, 1.6, -X, 1.76, -1.25, -Math.PI / 2, [0, 0.5, 1, 0.5], MINT), label(1.4, 1.4, 0, 1.92, -3.056, Math.PI, [0, 0, 0.5, 0.5], MINT));
  return mergeGeometries(parts);
}

const createParcelVanMaterial = () => createFleetMaterial(lettering(SHEET, SHEET, print));

export { print as printParcels, parcelVanGeometry, createParcelVanMaterial, PARCEL_VAN, DOORWAY, PLUM };
