import * as THREE from 'three/webgpu';
import { texture, uv } from 'three/tsl';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { addBreakable } from './breakable-sites.js';
import { BIKES, CAR } from './curb-plan.js';
import { bar, paint } from './motorcycle-model.js';

// The painted spaces along the curbs, their meters and signs
const WHITE = new THREE.Color(0xd9d6ca), LINE = 0.1, KERB = 0.22; // m
const STEEL = 0x8b9298, DARK = 0x2a2e33;

function paintSpaces(plan, builder) {
  const strip = (x0, z0, x1, z1) => builder.strip3D(x0, 0.013, z0, x1, 0.013, z1, LINE, WHITE);
  for (const { e, side, s, half } of plan.spaces) {
    const at = (a, out) => [e.sx + e.dx * a + e.rx * side * (half - out), e.sz + e.dz * a + e.rz * side * (half - out)];
    for (const end of [s - CAR.long / 2, s + CAR.long / 2]) {
      strip(...at(end, 0.05), ...at(end, CAR.wide));
      strip(...at(end - 0.55, CAR.wide), ...at(end + 0.55, CAR.wide));
    }
  }
  for (const row of plan.rows) {
    const at = (a, out) => [row.x + row.dx * a + row.nx * (out - 1.05), row.z + row.dz * a + row.nz * (out - 1.05)], half = BIKES.long / 2;
    strip(...at(-half, BIKES.wide), ...at(half, BIKES.wide));
    for (let a = -half; a <= half + 0.01; a += BIKES.long / 6) strip(...at(a - 0.45, 0.05), ...at(a + 0.45, BIKES.wide));
  }
}

// A meter with two heads, its screens towards the pavement (-z)
function meter() {
  const box = (w, h, d, x, y, z, hex) => paint(new THREE.BoxGeometry(w, h, d).translate(x, y + h / 2, z), hex);
  const parts = [bar([0, 0, 0], [0, 1.08, 0], 0.03, STEEL), paint(new THREE.CylinderGeometry(0.06, 0.075, 0.05, 14).translate(0, 0.025, 0), DARK), box(0.36, 0.045, 0.05, 0, 1.06, 0, STEEL)];
  for (const s of [-1, 1]) {
    const x = s * 0.14, round = (r, d, hex, z = 0) => paint(new THREE.CylinderGeometry(r, r, d, 20).rotateX(Math.PI / 2).translate(x, 1.36, z), hex);
    parts.push(box(0.17, 0.25, 0.11, x, 1.1, 0, DARK), round(0.085, 0.11, DARK), round(0.07, 0.116, 0xb9c4c0), box(0.1, 0.05, 0.12, x, 1.325, 0, 0x5f7a5a), box(0.07, 0.014, 0.118, x, 1.25, 0, 0xd9dde0), box(0.03, 0.03, 0.12, x - 0.03, 1.17, 0, 0xe0b32a), box(0.03, 0.03, 0.12, x + 0.03, 1.17, 0, 0x2f8f4a));
  }
  return mergeGeometries(parts);
}

function plates() {
  const canvas = document.createElement('canvas'), c = canvas.getContext('2d');
  canvas.width = 512;
  canvas.height = 384;
  const plate = (x, hex, draw) => {
    c.save();
    c.translate(x, 0);
    c.fillStyle = '#f5f5f0';
    c.fillRect(0, 0, 256, 384);
    c.strokeStyle = c.fillStyle = hex;
    c.lineWidth = 8;
    c.beginPath();
    c.roundRect(12, 12, 232, 360, 18);
    c.stroke();
    c.textAlign = 'center';
    draw();
    c.restore();
  };
  const words = (text, y, size) => { c.font = `800 ${size}px "Arial Narrow", Arial, sans-serif`; c.fillText(text, 128, y, 210); };
  const arrow = (y) => { c.fillRect(70, y - 6, 116, 12); for (const s of [-1, 1]) { c.beginPath(); c.moveTo(128 + s * 88, y); c.lineTo(128 + s * 56, y - 20); c.lineTo(128 + s * 56, y + 20); c.fill(); } };
  plate(0, '#1f7a3f', () => { words('2', 140, 130); words('HOUR', 190, 46); words('PARKING', 240, 46); words('PAY AT METER', 285, 30); arrow(330); });
  plate(256, '#1f7a3f', () => {
    words('PARKING', 78, 46);
    // A motorbike
    c.lineWidth = 11;
    for (const x of [72, 184]) { c.beginPath(); c.arc(x, 178, 27, 0, Math.PI * 2); c.stroke(); }
    c.beginPath();
    c.moveTo(72, 178); c.lineTo(108, 140); c.lineTo(160, 140); c.lineTo(184, 178); c.moveTo(160, 140); c.lineTo(150, 108); c.lineTo(172, 104); c.moveTo(108, 140); c.lineTo(78, 132); c.moveTo(100, 176); c.lineTo(150, 176); c.lineTo(160, 140);
    c.stroke();
    words('MOTORCYCLES', 250, 42);
    words('ONLY', 292, 42);
    arrow(332);
  });
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  return map;
}

// Both sides of a plate; look: its half of the sheet
function plateShape(look) {
  const shape = mergeGeometries([0, Math.PI].map((turn) => new THREE.PlaneGeometry(0.32, 0.48).translate(0, 2.25, 0.034).rotateY(turn))), { uv: at } = shape.attributes;
  for (let i = 0; i < at.count; i++) at.setX(i, (at.getX(i) + look) / 2);
  return shape;
}

function createCurbParking(scene, plan, builder) {
  paintSpaces(plan, builder);
  const group = builder.build(), metal = new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.45, metalness: 0.4 });
  const face = new THREE.MeshStandardNodeMaterial({ roughness: 0.5, colorNode: texture(plates(), uv()).rgb }), up = new THREE.Vector3(0, 1, 0), one = new THREE.Vector3(1, 1, 1);
  group.name = 'CurbParking';
  const add = (geometry, material, matrices, shadow) => {
    if (!matrices.length) return;
    const mesh = new THREE.InstancedMesh(geometry, material, matrices.length);
    matrices.forEach((matrix, i) => mesh.setMatrixAt(i, matrix));
    mesh.castShadow = shadow;
    mesh.receiveShadow = true;
    mesh.userData.cullDistance = 170;
    group.add(mesh);
  };
  const stand = (list, tall, r) => list.map(({ x, z, yaw }) => {
    const matrix = new THREE.Matrix4().compose(new THREE.Vector3(x, KERB, z), new THREE.Quaternion().setFromAxisAngle(up, yaw), one);
    addBreakable({ kind: 'meter', x, y: KERB, z, r, height: tall, bodies: [{ matrices: [matrix], a: [x, KERB, z], b: [x, KERB + tall, z], r: 0.08 }] });
    return matrix;
  });
  add(meter(), metal, stand(plan.meters, 1.4, 0.09), true);
  const poles = stand(plan.signs, 2.4, 0.05);
  add(mergeGeometries([bar([0, 0, 0], [0, 2.55, 0], 0.026, STEEL)]), metal, poles, true);
  for (const look of [0, 1]) add(plateShape(look), face, poles.filter((_, i) => plan.signs[i].look === look), true);
  scene.add(group);
  return group;
}

export { createCurbParking };
