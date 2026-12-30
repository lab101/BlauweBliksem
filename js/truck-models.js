import * as THREE from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { bar } from './supercar-shapes.js';
import { rod, tube } from './skin-plates.js';
import { tile, truckCab } from './truck-cab.js';
import { truckCabin } from './truck-cabin.js';
import { LAMP, box, createFleetMaterial, disc, label, lettering, part, slab } from './fleet-shapes.js';
import { saved } from './saved.js';

// Large trucks: one cab and chassis with different loads. Every truck belongs to a firm of this city only
const TRUCK = { wheelX: 1.0, wheelZ: 2.9, wheelRadius: 0.5, zFront: 4.42, zRear: -4.5, halfWidth: [[0, 1.2]], archFlare: 0, headlight: [0.88, 0.86] };
const HALF = 1.2, ARCH = 0.6, DARK = 0x17181b, RUBBER = 0x0c0c0d, STEEL = 0x9aa0a4, GLASS = 0x0d1317, AMBER = 0xff9a1a;
const SIDE = { bananas: [0, 0.5, 0.5, 0.5], pianos: [0.5, 0.5, 0.5, 0.5], gravel: [0, 0.25, 0.5, 0.25], concrete: [0.5, 0.25, 0.5, 0.25], garbage: [0, 0, 0.25, 0.25] };

const PLATES = [[1024, 768, 256, 128], [1280, 768, 256, 128], [1536, 768, 256, 128], [1792, 768, 256, 128], [1024, 896, 256, 128]];
const cut = ([x, y, w, h]) => [x / 2048, 1 - (y + h) / 1024, w / 2048, h / 1024], BADGE = cut([512, 768, 512, 128]);

const font = (c, style, size) => { c.font = `${style} ${size}px Inter, Arial, sans-serif`; };

function firms(c) {
  const cell = (x, y, w, h, back, draw) => {
    c.save();
    c.beginPath();
    c.rect(x, y, w, h);
    c.clip();
    c.translate(x, y);
    if (back) { c.fillStyle = back; c.fillRect(0, 0, w, h); }
    c.lineCap = c.lineJoin = 'round';
    draw();
    c.restore();
  };
  cell(0, 0, 1024, 512, '#ffd23c', () => {
    c.fillStyle = '#2c7a4b';
    c.fillRect(0, 440, 1024, 72);
    // A hand of bananas
    for (let i = 0; i < 4; i++) {
      c.save();
      c.translate(205, 100);
      c.rotate(0.62 - i * 0.36);
      c.fillStyle = i % 2 ? '#fff0a0' : '#fffbe0';
      c.strokeStyle = '#6b4a12';
      c.lineWidth = 7;
      c.beginPath();
      c.moveTo(-14, 0);
      c.quadraticCurveTo(-78, 150, 28, 268);
      c.quadraticCurveTo(52, 272, 48, 250);
      c.quadraticCurveTo(10, 150, 18, 0);
      c.closePath();
      c.fill();
      c.stroke();
      c.restore();
    }
    c.fillStyle = '#6b4a12';
    c.fillRect(184, 62, 44, 50);
    c.fillStyle = '#1f5a36';
    font(c, 'italic 900', 128);
    c.fillText('Big Bend', 420, 190, 570);
    font(c, '900', 92);
    c.fillText('BANANAS', 420, 300, 560);
    c.fillStyle = '#6b4a12';
    font(c, '700', 40);
    c.fillText('ripe on arrival', 424, 372, 500);
    c.fillStyle = '#ffd23c';
    c.fillText('fruit for the whole block', 40, 490, 700);
  });
  cell(1024, 0, 1024, 512, '#1e3154', () => {
    // Keys along the bottom, a grand piano on wheels
    c.fillStyle = '#f6f1e4';
    c.fillRect(0, 400, 1024, 112);
    c.fillStyle = '#12151c';
    for (let i = 0; i < 24; i++) { c.fillRect(i * 43, 400, 3, 112); if (![2, 6].includes(i % 7)) c.fillRect(i * 43 + 30, 400, 26, 66); }
    c.fillStyle = '#e4b04a';
    c.beginPath();
    c.moveTo(70, 210);
    c.lineTo(330, 210);
    c.lineTo(330, 262);
    c.lineTo(70, 262);
    c.closePath();
    c.fill();
    c.beginPath();
    c.moveTo(96, 200);
    c.quadraticCurveTo(140, 60, 336, 66);
    c.lineTo(322, 88);
    c.quadraticCurveTo(170, 96, 128, 200);
    c.fill();
    for (const x of [96, 200, 304]) { c.fillRect(x - 7, 262, 14, 62); c.beginPath(); c.arc(x, 338, 17, 0, 7); c.fill(); }
    c.fillStyle = '#f6f1e4';
    font(c, 'italic 800', 116);
    c.fillText('Heavy Notes', 390, 176, 600);
    c.fillStyle = '#e4b04a';
    font(c, '800', 62);
    c.fillText('PIANO MOVERS', 392, 268, 580);
    c.fillStyle = '#f6f1e4';
    font(c, '500', 38);
    c.fillText('five floors up, no lift, no problem', 394, 336, 590);
  });
  cell(0, 512, 1024, 256, null, () => {
    c.fillStyle = '#ffffff';
    font(c, '900', 150);
    c.fillText('ROCK & ROLL', 40, 140, 940);
    font(c, '700', 60);
    c.fillText('gravel, sand and rubble', 46, 215, 900);
  });
  cell(1024, 512, 1024, 256, null, () => {
    c.fillStyle = '#ffffff';
    font(c, 'italic 900', 150);
    c.fillText('Dizzy Concrete', 40, 140, 940);
    font(c, '700', 60);
    c.fillText('we turn all day', 46, 215, 900);
  });
  cell(0, 768, 512, 256, null, () => {
    c.fillStyle = '#ffffff';
    c.textAlign = 'center';
    font(c, '900', 92);
    c.fillText('RUBBISH', 256, 105, 480);
    c.fillText('& SONS', 256, 185, 480);
    font(c, '700', 34);
    c.fillText('always picked last', 256, 235, 460);
  });
  // The maker of the trucks, and five number plates
  cell(512, 768, 512, 128, '#0b0c0e', () => {
    c.fillStyle = '#e6e9eb';
    c.textAlign = 'center';
    font(c, 'italic 900', 104);
    c.fillText('GRUNT', 256, 100, 480);
  });
  ['RIPE 4U', 'B FLAT', 'ROCK 01', 'SPIN ME', 'WHIFF'].forEach((name, i) => cell(...PLATES[i], '#f3c21c', () => {
    c.fillStyle = '#1d2c56';
    c.fillRect(0, 0, 256, 24);
    c.textAlign = 'center';
    font(c, '800', 74);
    c.fillText(name, 128, 92, 236);
    font(c, '700', 18);
    c.fillText('COMMERCIAL', 128, 118, 200);
    c.fillStyle = '#ffffff';
    c.fillText('NEW YORK', 128, 19, 200);
  }));
}

const shape = (points, holes) => { const s = new THREE.Shape(); points(s); return holes ? holes(s) : s; };

const plateBehind = (i) => [box(0, 0.8, -4.47, 0.36, 0.18, 0.03, DARK), label(0.32, 0.15, 0, 0.8, -4.488, Math.PI, cut(PLATES[i]))];

// Red and white tape along a side, from z0 to z1
const tape = (s, y, z0, z1) => Array.from({ length: Math.round((z1 - z0) / 0.3) }, (_, i) => box(s * (HALF + 0.037), y, z0 + 0.15 + i * 0.3, 0.004, 0.05, 0.295, i % 2 ? 0xe8e6e0 : 0xb81818, LAMP.gloss));

function chassis() {
  const parts = [box(0, 0.62, -2.9, 1.7, 0.16, 0.16, DARK, LAMP.matt), box(0, 0.62, 2.9, 1.7, 0.16, 0.16, DARK, LAMP.matt)];
  for (const x of [-0.42, 0.42]) parts.push(box(x, 0.88, -1.1, 0.09, 0.26, 6.7, DARK, LAMP.matt));
  for (const z of [-4.1, -2.2, -0.4, 1.4]) parts.push(box(0, 0.88, z, 0.8, 0.18, 0.1, DARK, LAMP.matt));
  parts.push(rod([0, 0.68, 1.9], [0, 0.62, -2.7], 0.055, 0x3a3d41), part(new THREE.SphereGeometry(0.26, 16, 12).translate(0, 0.6, -2.9), DARK, LAMP.matt));
  for (const s of [-1, 1]) {
    const turn = s > 0 ? LAMP.left : LAMP.right;
    // Rear axle: the inner tyre, leaf springs, mudguard with its flap
    parts.push(part(new THREE.CylinderGeometry(0.5, 0.5, 0.26, 26).rotateZ(Math.PI / 2).translate(s * 0.68, 0.5, -2.9), RUBBER, LAMP.matt));
    for (let i = 0; i < 4; i++) parts.push(box(s * 0.42, 0.68 + i * 0.022, -2.9, 0.08, 0.018, 1.3 - i * 0.24, 0x2f3236, LAMP.matt));
    parts.push(part(new THREE.CylinderGeometry(0.62, 0.62, 0.56, 22, 1, true, 0, Math.PI).rotateZ(Math.PI / 2).rotateX(-Math.PI / 2).translate(s * 0.93, 0.5, -2.9), DARK, LAMP.matt), box(s * 0.93, 0.48, -3.62, 0.54, 0.52, 0.02, RUBBER, LAMP.matt), box(s * 0.93, 0.27, -3.634, 0.5, 0.05, 0.01, 0xe8e6e0));
    if (s > 0) {
      // Fuel tank with its straps, cap and step
      parts.push(part(new THREE.CylinderGeometry(0.29, 0.29, 1.3, 26).rotateX(Math.PI / 2).translate(0.88, 0.74, 1.2), STEEL, LAMP.chrome), part(new THREE.CylinderGeometry(0.05, 0.05, 0.05, 14).rotateZ(-0.6).translate(1.05, 1.0, 1.6), DARK), box(0.98, 1.0, 0.95, 0.24, 0.025, 0.5, 0x7d8286, LAMP.chrome));
      for (const z of [0.72, 1.2, 1.68]) parts.push(part(new THREE.CylinderGeometry(0.297, 0.297, 0.05, 26, 1, true).rotateX(Math.PI / 2).translate(0.88, 0.74, z), 0x3a3d41));
    } else {
      // Batteries, an air tank, the tool chest
      parts.push(box(-0.9, 0.76, 1.55, 0.52, 0.42, 0.56, 0x2b2d31, LAMP.matt), box(-0.9, 0.985, 1.55, 0.56, 0.035, 0.6, 0x3a3d41, LAMP.matt), box(-1.165, 0.86, 1.55, 0.015, 0.06, 0.12, STEEL, LAMP.chrome));
      parts.push(part(new THREE.CylinderGeometry(0.13, 0.13, 0.62, 18).rotateX(Math.PI / 2).translate(-1.0, 0.66, 0.86), 0x4a4e52), part(new THREE.SphereGeometry(0.13, 14, 8).scale(1, 1, 0.45).translate(-1.0, 0.66, 1.17), 0x4a4e52), part(new THREE.SphereGeometry(0.13, 14, 8).scale(1, 1, 0.45).translate(-1.0, 0.66, 0.55), 0x4a4e52));
    }
    // Rails that keep cyclists out, on their posts
    for (const y of [0.52, 0.78]) parts.push(box(s * 1.13, y, -0.95, 0.03, 0.1, 2.1, STEEL, LAMP.chrome));
    for (const z of [-1.85, -0.95, -0.05]) parts.push(box(s * 1.1, 0.72, z, 0.04, 0.5, 0.05, DARK, LAMP.matt));
    // Rear lamps: brake, indicator and reverse behind one frame
    parts.push(box(s * 0.93, 0.84, -4.46, 0.5, 0.2, 0.06, 0x101113), box(s * 0.79, 0.84, -4.495, 0.16, 0.15, 0.02, 0xb01010, LAMP.brake), box(s * 0.95, 0.84, -4.495, 0.12, 0.15, 0.02, AMBER, turn), box(s * 1.08, 0.84, -4.495, 0.1, 0.15, 0.02, 0xe8ecec, LAMP.gloss), disc(s * 0.79, 0.84, -4.505, 0.05, 0.012, 0xd42020, LAMP.brake));
    for (const z of [1.6, -0.6, -3.8]) parts.push(box(s * 1.175, 1.06, z, 0.025, 0.07, 0.13, DARK), box(s * 1.19, 1.06, z, 0.012, 0.045, 0.1, AMBER, LAMP.marker));
  }
  parts.push(box(0, 0.54, -4.44, 2.24, 0.14, 0.1, 0xd9d2c4), tube([[0.2, 0.9, 2.2], [0.5, 0.45, 2.1], [0.56, 0.42, 1.4], [0.6, 0.42, 0.6]], 0.05, 0x6b5b4c));
  for (let i = -4; i <= 4; i += 2) parts.push(box(i * 0.25, 0.54, -4.495, 0.24, 0.13, 0.012, 0xc01818, LAMP.gloss));
  return parts;
}

function boxBody(sheet, tint) {
  const w = HALF * 2, X = HALF + 0.012, parts = [box(0, 2.42, -1.2, w, 2.5, 6.5, tint)];
  parts.push(label(6.3, 2.36, X, 2.42, -1.2, Math.PI / 2, sheet), label(6.3, 2.36, -X, 2.42, -1.2, -Math.PI / 2, sheet));
  for (const s of [-1, 1]) {
    for (const y of [1.18, 3.66]) parts.push(box(s * HALF, y, -1.2, 0.07, 0.08, 6.56, STEEL));
    for (const z of [2.04, -4.44]) parts.push(box(s * HALF, 2.42, z, 0.07, 2.54, 0.07, STEEL));
    parts.push(box(s * 1.05, 3.58, -4.47, 0.12, 0.06, 0.03, 0xb01010, LAMP.brake));
  }
  // Roller door, its handle, the cooling unit over the cab
  for (let i = 0; i < 9; i++) parts.push(box(0, 1.36 + i * 0.255, -4.465, 2.08, 0.235, 0.03, 0xd6d8d8));
  parts.push(box(0, 1.33, -4.5, 0.4, 0.05, 0.04, STEEL, LAMP.chrome), box(0, 1.46, -4.5, 0.16, 0.12, 0.03, STEEL, LAMP.chrome), box(0, 3.42, 2.24, 1.5, 0.5, 0.4, 0xe4e6e6), box(0, 3.42, 2.445, 1.36, 0.38, 0.015, DARK, LAMP.matt));
  for (let i = 0; i < 9; i++) parts.push(box(0, 3.26 + i * 0.04, 2.458, 1.32, 0.014, 0.016, 0x8f9498));
  for (const s of [-1, 1]) {
    parts.push(...tape(s, 1.18, -4.4, 2.0), rod([s * 1.12, 1.25, -4.5], [s * 1.12, 2.1, -4.5], 0.016, 0xffb81c));
    // Corner caps, rows of rivets, hinges of the tail lift
    for (const z of [2.04, -4.44]) for (const y of [1.18, 3.66]) parts.push(box(s * (HALF + 0.01), y, z, 0.1, 0.14, 0.12, 0x7d8286, LAMP.chrome));
    for (let i = 0; i < 22; i++) for (const y of [1.255, 3.585]) parts.push(box(s * (HALF + 0.036), y - (y > 2 ? -0.075 : 0.075), -4.3 + i * 0.29, 0.008, 0.02, 0.02, 0x6d7276, LAMP.chrome));
    parts.push(rod([s * 0.62, 0.72, -4.2], [s * 0.62, 1.12, -4.62], 0.035, 0x55595d));
  }
  parts.push(box(0, 1.12, -4.64, 2.1, 0.05, 0.32, 0x7d8286, LAMP.chrome));
  return parts;
}

// Roll of the dice that is the same for everyone
const grain = (x, z) => { const v = Math.sin(x * 127.1 + z * 311.7) * 43758.5453; return v - Math.floor(v); };

function tipper(sheet, tint) {
  const parts = [], X = HALF + 0.012;
  const outline = shape((s) => { s.moveTo(-4.35, 1.25); s.lineTo(1.75, 1.12); s.lineTo(2.05, 1.5); s.lineTo(2.05, 2.62); s.lineTo(-4.5, 2.5); s.closePath(); });
  parts.push(part(slab(outline, HALF, 0.04), tint), box(0, 2.72, 2.5, 2.3, 0.07, 1.1, tint), box(0, 2.66, 2.0, 2.3, 0.18, 0.07, tint));
  for (const s of [-1, 1]) {
    for (let i = 0; i < 7; i++) parts.push(box(s * (HALF + 0.03), 1.9, -4.05 + i * 0.95, 0.08, 1.25, 0.12, tint));
    parts.push(box(s * HALF, 2.6, -1.2, 0.14, 0.12, 6.6, tint), label(3.4, 0.85, s * (X + 0.062), 1.92, -1.2, s * Math.PI / 2, sheet, tint));
  }
  parts.push(label(1.8, 0.45, 0, 1.95, -4.53, Math.PI, sheet, tint), box(0, 1.3, -4.5, 2.3, 0.1, 0.08, DARK));
  // Rolled up cover, ladder, hinges of the tailgate, the ram that lifts it
  parts.push(part(new THREE.CylinderGeometry(0.1, 0.1, 2.3, 16).rotateZ(Math.PI / 2).translate(0, 2.84, 2.1), 0x2c3b30, LAMP.matt), rod([0, 0.95, 1.7], [0, 1.6, 1.95], 0.09, STEEL, LAMP.chrome));
  for (const s of [-1, 1]) {
    parts.push(...tape(s, 1.18, -4.2, 1.6), part(new THREE.CylinderGeometry(0.05, 0.05, 0.2, 12).rotateZ(Math.PI / 2).translate(s * 1.05, 2.55, -4.52), STEEL, LAMP.chrome), rod([s * 1.12, 1.35, -4.56], [s * 1.12, 2.5, -4.56], 0.022, 0x3a3d41));
    for (const x of [-1.08, 1.08]) parts.push(box(x, 1.95, -4.52, 0.08, 1.15, 0.05, tint));
  }
  for (let i = 0; i < 5; i++) parts.push(rod([-1.3, 1.35 + i * 0.27, 1.32], [-1.3, 1.35 + i * 0.27, 1.62], 0.012, STEEL, LAMP.chrome));
  for (const z of [1.32, 1.62]) parts.push(rod([-1.3, 1.2, z], [-1.3, 2.6, z], 0.014, STEEL, LAMP.chrome));
  // The heap
  const heap = new THREE.PlaneGeometry(2.25, 6.3, 16, 40).rotateX(-Math.PI / 2), at = heap.attributes.position;
  for (let i = 0; i < at.count; i++) {
    const x = at.getX(i) / 1.12, z = at.getZ(i) / 3.15, edge = Math.max(0, 1 - x * x) * Math.max(0, 1 - z ** 4);
    at.setY(i, 2.46 + 0.62 * edge * (0.75 + 0.25 * Math.sin(z * 5.2 + 0.6)) + edge * 0.09 * grain(x, z));
  }
  heap.translate(0, 0, -1.2);
  heap.computeVertexNormals();
  parts.push(part(heap, 0x8b7455));
  return parts;
}

function mixer(sheet, tint) {
  const parts = [], tilt = 0.2, middle = [0, 2.35, -1.35];
  const outline = [[0.02, -2.75], [0.55, -2.75], [0.72, -2.45], [1.12, -0.95], [1.18, 0.1], [1.12, 1.0], [0.78, 2.0], [0.5, 2.55], [0.56, 2.7], [0.44, 2.72], [0.4, 2.4]];
  // From the cab (narrow, low) to the opening at the back (high)
  const put = (geometry) => geometry.rotateX(-Math.PI / 2 + tilt).translate(...middle);
  parts.push(part(put(new THREE.LatheGeometry(outline.map(([r, h]) => new THREE.Vector2(r, h)), 36)), 0xf0ede4));
  // Two bands wound round the drum
  const wide = (h) => { let k = 1; while (k < 8 && outline[k + 1][1] < h) k++; const [a, b] = [outline[k], outline[k + 1]]; return a[0] + (b[0] - a[0]) * (h - a[1]) / (b[1] - a[1]); };
  for (const start of [0, Math.PI]) {
    const position = [], index = [];
    for (let i = 0; i <= 90; i++) {
      const h = -2.3 + i / 90 * 4.3, a = start + h * 1.5;
      for (const off of [-0.16, 0.16]) { const y = h + off, r = wide(y) + 0.012; position.push(Math.cos(a) * r, y, Math.sin(a) * r); }
      if (i < 90) { const k = i * 2; index.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
    }
    const band = new THREE.BufferGeometry();
    band.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
    band.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(position.length / 3 * 2), 2));
    band.setIndex(index);
    band.computeVertexNormals();
    parts.push(part(put(band), tint));
  }
  // Stands, funnel, chute, water tank and the firm's board
  parts.push(box(0, 1.3, 1.45, 1.3, 0.9, 0.3, tint), box(0, 1.6, -3.7, 1.5, 1.1, 0.18, tint));
  parts.push(part(new THREE.CylinderGeometry(0.62, 0.3, 0.6, 4, 1, true).rotateY(Math.PI / 4).translate(0, 3.42, -4.1), tint), part(new THREE.CylinderGeometry(0.6, 0.29, 0.58, 4, 1, true).rotateY(Math.PI / 4).scale(-1, 1, 1).translate(0, 3.42, -4.1), DARK));
  for (const s of [-1, 1]) parts.push(part(bar([s * 0.6, 1.1, -3.9], [s * 0.42, 3.2, -4.05], 0.07), tint), part(bar([s * 0.22, 2.5, -4.1], [s * 0.18, 1.3, -4.75], 0.03, 0.2), STEEL), label(2.6, 0.65, s * (HALF + 0.02), 1.32, -0.9, s * Math.PI / 2, sheet, tint), box(s * HALF, 1.32, -0.9, 0.03, 0.66, 2.7, tint));
  parts.push(part(bar([0, 2.42, -4.15], [0, 1.22, -4.8], 0.4, 0.03), STEEL));
  // The ring the drum rolls on, its motor, a ladder up to the funnel, hoses, a gauge on the water tank, a control box
  parts.push(part(put(new THREE.CylinderGeometry(0.93, 0.93, 0.1, 40).translate(0, 1.55, 0)), 0x6d7276, LAMP.chrome), part(put(new THREE.CylinderGeometry(0.3, 0.36, 0.36, 20).translate(0, -2.86, 0)), 0x3a3d41));
  for (const z of [-4.28, -3.98]) parts.push(rod([-0.95, 0.9, z], [-0.8, 3.45, z], 0.018, STEEL, LAMP.chrome));
  for (let i = 0; i < 9; i++) parts.push(rod([-0.93 + i * 0.0165, 1.15 + i * 0.28, -4.28], [-0.93 + i * 0.0165, 1.15 + i * 0.28, -3.98], 0.012, STEEL, LAMP.chrome));
  parts.push(tube([[0.7, 2.2, 1.95], [0.95, 1.7, 1.75], [1.0, 1.25, 0.9], [0.98, 1.1, -0.5]], 0.025, RUBBER, LAMP.matt), tube([[0.95, 1.2, -3.2], [1.12, 1.5, -3.5], [0.95, 1.9, -3.7]], 0.03, 0x1f5fa8), box(1.0, 1.55, -3.62, 0.24, 0.34, 0.26, 0x2b2d31), box(1.125, 1.6, -3.62, 0.01, 0.14, 0.16, 0xffb81c), rod([0.55, 2.62, 2.25], [0.9, 2.62, 2.15], 0.012, 0x9fd4e8, LAMP.gloss));
  for (const s of [-1, 1]) parts.push(...tape(s, 0.985, -4.0, 1.6), part(new THREE.TorusGeometry(0.31, 0.02, 8, 24).rotateY(Math.PI / 2).translate(s * 0.6, 2.35, 1.95), 0x3a3d41));
  parts.push(part(new THREE.CylinderGeometry(0.3, 0.3, 1.9, 20).rotateZ(Math.PI / 2).translate(0, 2.35, 1.95), STEEL), box(0, 1.03, -1.1, 2.2, 0.08, 6.2, DARK));
  return parts;
}

// Loads at the back: a hopper with its blade, the ribbed body behind the cab
function garbage(sheet, tint) {
  const parts = [], X = HALF + 0.012;
  const body = shape((s) => { s.moveTo(-2.75, 1.05); s.lineTo(2.0, 1.05); s.lineTo(2.0, 3.0); s.quadraticCurveTo(2.0, 3.25, 1.7, 3.25); s.lineTo(-2.4, 3.25); s.lineTo(-2.75, 3.1); s.closePath(); });
  const tail = shape((s) => { s.moveTo(-2.72, 0.95); s.lineTo(-4.1, 0.8); s.lineTo(-4.35, 1.2); s.lineTo(-3.75, 1.6); s.lineTo(-3.85, 2.5); s.lineTo(-3.4, 3.2); s.lineTo(-2.72, 3.2); s.closePath(); });
  parts.push(part(slab(body, HALF, 0.06), tint), part(slab(tail, HALF - 0.03, 0.05), 0x3c4a45));
  for (const s of [-1, 1]) {
    for (const z of [-2.3, -1.35, 1.0, 1.75]) parts.push(box(s * (HALF + 0.02), 2.1, z, 0.06, 1.9, 0.1, tint));
    parts.push(label(2.2, 1.1, s * (X + 0.012), 2.3, -0.18, s * Math.PI / 2, sheet, tint), part(bar([s * 1.0, 3.05, -2.9], [s * 1.0, 1.75, -3.95], 0.05), STEEL));
    // Handles and steps for the crew
    parts.push(part(bar([s * 1.24, 1.3, -3.5], [s * 1.24, 2.3, -3.5], 0.022), 0xffb81c), box(s * 1.05, 0.55, -4.2, 0.4, 0.05, 0.35, STEEL), box(s * 0.95, 3.12, -3.42, 0.14, 0.1, 0.06, AMBER, LAMP.marker));
  }
  parts.push(box(0, 1.32, -3.95, 1.9, 0.1, 0.6, 0x141614), box(0, 2.05, -3.86, 1.9, 0.75, 0.06, 0x59655f), box(0, 1.24, -4.36, 2.2, 0.14, 0.06, 0xffb81c));
  // Rams, hoses, work lights, a camera, warning stripes
  for (const s of [-1, 1]) {
    parts.push(rod([s * 1.22, 2.95, -2.95], [s * 1.22, 2.1, -3.55], 0.05, 0x2b2d31), rod([s * 1.22, 2.3, -3.42], [s * 1.22, 1.6, -3.9], 0.028, 0xc9cdd0, LAMP.chrome), tube([[s * 1.18, 3.05, -2.75], [s * 1.27, 2.8, -2.95], [s * 1.25, 2.3, -3.1], [s * 1.18, 2.0, -3.3]], 0.014, RUBBER, LAMP.matt));
    parts.push(...tape(s, 1.13, -2.6, 1.9), box(s * 0.7, 3.24, -3.35, 0.2, 0.12, 0.1, DARK), box(s * 0.7, 3.24, -3.405, 0.17, 0.09, 0.012, 0xf4f4ee, LAMP.gloss), box(s * 1.16, 1.5, -3.98, 0.03, 0.3, 0.2, 0xffb81c));
    for (let i = 0; i < 4; i++) parts.push(part(bar([s * (0.22 + i * 0.24), 2.72, -3.78 + 0.0], [s * (0.34 + i * 0.24), 2.98, -3.6], 0.09, 0.02), i % 2 ? 0xe8e6e0 : 0xc01818));
  }
  parts.push(box(0, 3.27, -3.38, 0.09, 0.08, 0.1, DARK), rod([-1.0, 1.42, -4.2], [1.0, 1.42, -4.2], 0.02, 0x6d7276, LAMP.chrome), box(1.23, 1.55, 1.4, 0.05, 0.36, 0.26, 0x2b2d31), box(1.26, 1.62, 1.4, 0.01, 0.06, 0.18, 0xc01818));
  // What was picked up last
  for (let i = 0; i < 7; i++) parts.push(part(new THREE.IcosahedronGeometry(0.2 + grain(i, 3) * 0.12, 1).scale(1, 0.8, 0.9).translate(-0.8 + i * 0.27, 1.48, -3.95 + grain(i, 8) * 0.12), i % 3 ? 0x17181b : 0xe8e8e0));
  return parts;
}

const cab = (tint, plate, look) => truckCab(tint, { plate: cut(PLATES[plate]), badge: BADGE, ...look });
const TRUCKS = {
  bananas: () => [...cab(0x2c7a4b, 0, { grille: 'bars', trim: 0x2c7a4b, visor: 'dark' }), ...boxBody(SIDE.bananas, 0xffd23c), ...plateBehind(0)],
  pianos: () => [...cab(0xe9e4d6, 1, { grille: 'slats', chrome: true, visor: 'paint', horns: true }), ...boxBody(SIDE.pianos, 0x1e3154), ...plateBehind(1)],
  gravel: () => [...cab(0xc7472c, 2, { grille: 'mesh', chrome: true, horns: true, pipe: true, visor: 'dark' }), ...tipper(SIDE.gravel, 0xc7472c), ...plateBehind(2)],
  garbage: () => [...cab(0xf0ede4, 4, { grille: 'slats', beacon: true }), ...garbage(SIDE.garbage, 0x2f8f5b), ...plateBehind(4)],
  concrete: () => [...cab(0xf0ede4, 3, { grille: 'bars', trim: 0x1f7f8c, beacon: true, pipe: true, visor: 'paint' }), ...mixer(SIDE.concrete, 0x1f7f8c), ...plateBehind(3)]
};
const TRUCK_KINDS = Object.keys(TRUCKS);

const truckGeometry = (kind) => saved(`truck ${kind}`, () => mergeGeometries([...chassis(), ...TRUCKS[kind]()]));
const createTruckMaterial = () => createFleetMaterial(lettering(2048, 1024, firms), 1.5, truckCabin);

export { TRUCK, TRUCK_KINDS, firms as printFirms, truckGeometry, createTruckMaterial };
