import * as THREE from 'three/webgpu';
import { mix, smoothstep, texture, uv } from 'three/tsl';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { addBreakable } from './breakable-sites.js';
import { SHELTER } from './bus-stop-sites.js';
import { cityUniforms, transparentEffectMRT } from './tsl-materials.js';

// Shelters by the bus stops: a slim roof on posts with a glass back, a bench, a lit poster and the sign of the stop.
// x: from the kerb (0) to the houses (negative), z: along the street
const STEEL = 0x4a5057, DARK = 0x23272c, WOOD = 0x8a6440, BLUE = 0x1c5fae;
const BACK = -1.36, FRONT = -0.42, TOP = 2.5, MID = SHELTER.along, HALF = SHELTER.half;
const SIGN = 4.15; // m along: next to the front door
const POSTERS = 4, WIDE = 320, TALL = 512;

function painted(geometry, hex) {
  const g = geometry.index ? geometry.toNonIndexed() : geometry, { count } = g.attributes.position, color = new THREE.Color(hex), values = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) color.toArray(values, i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(values, 3));
  g.deleteAttribute('uv');
  return g;
}
const box = (w, h, d, x, y, z, hex) => painted(new THREE.BoxGeometry(w, h, d).translate(x, y, z), hex);
const tube = (r, h, x, y, z, hex) => painted(new THREE.CylinderGeometry(r, r, h, 10).translate(x, y + h / 2, z), hex);

function frame() {
  const parts = [], ends = [MID - HALF, MID, MID + HALF];
  for (const z of ends) {
    parts.push(box(0.07, TOP, 0.07, BACK, TOP / 2, z, STEEL), box(0.95, 0.09, 0.06, (BACK + FRONT) / 2, TOP - 0.04, z, STEEL), box(0.16, 0.02, 0.16, BACK, 0.01, z, DARK));
  }
  for (const y of [0.32, 2.3]) parts.push(box(0.045, 0.05, HALF * 2, BACK, y, MID, STEEL));
  // The roof, with a gutter along the street and a name board
  parts.push(box(1.22, 0.05, HALF * 2 + 0.3, -0.86, TOP + 0.03, MID, DARK), box(0.05, 0.2, HALF * 2 + 0.3, -0.25, TOP - 0.03, MID, STEEL), box(0.012, 0.13, 1.5, -0.219, TOP - 0.03, MID, BLUE));
  // A bench of planks with arm rests
  for (const x of [-1.2, -1.07, -0.94]) parts.push(box(0.11, 0.035, 1.7, x, 0.47, MID + 0.95, WOOD));
  for (const z of [0.15, 0.95, 1.75]) parts.push(box(0.36, 0.44, 0.05, -1.07, 0.23, MID + z, DARK), box(0.34, 0.03, 0.05, -1.07, 0.68, MID + z, STEEL), box(0.03, 0.2, 0.05, -0.92, 0.58, MID + z, STEEL));
  // The case of the poster at the end where the traffic comes from
  parts.push(box(0.98, 1.86, 0.12, (BACK + FRONT) / 2, 1.27, MID - HALF, DARK));
  // The sign on its own pole
  parts.push(tube(0.035, 2.95, -0.36, 0, SIGN, STEEL), box(0.045, 0.78, 0.5, -0.36, 2.62, SIGN + 0.27, DARK), box(0.05, 0.62, 0.3, -0.36, 1.45, SIGN + 0.02, DARK));
  return mergeGeometries(parts);
}

function glass() {
  const parts = [[MID - HALF / 2], [MID + HALF / 2]].map(([z]) => new THREE.BoxGeometry(0.015, 1.92, HALF - 0.1).translate(BACK, 1.31, z));
  parts.push(new THREE.BoxGeometry(0.72, 1.92, 0.015).translate((BACK + FRONT) / 2 - 0.08, 1.31, MID + HALF));
  return mergeGeometries(parts);
}

// A picture from the sheet on a plane; column 0-3: posters, 4: the sign, 5: the timetable
function picture(column, w, h, turn, x, y, z) {
  const g = new THREE.PlaneGeometry(w, h), at = g.attributes.uv;
  for (let i = 0; i < at.count; i++) at.setX(i, (column + at.getX(i)) / (POSTERS + 2));
  return g.rotateY(turn).translate(x, y, z);
}
const poster = (column) => mergeGeometries([0, Math.PI].map((turn) => picture(column, 0.86, 1.7, turn, (BACK + FRONT) / 2, 1.27, MID - HALF + (turn ? -0.064 : 0.064))));
const signs = () => mergeGeometries([-1, 1].flatMap((side) => [
  picture(4, 0.48, 0.76, side * Math.PI / 2, -0.36 + side * 0.026, 2.62, SIGN + 0.27), picture(5, 0.27, 0.58, side * Math.PI / 2, -0.36 + side * 0.028, 1.45, SIGN + 0.02)
]));

function sheet() {
  const canvas = document.createElement('canvas');
  canvas.width = WIDE * (POSTERS + 2);
  canvas.height = TALL;
  const ctx = canvas.getContext('2d');
  const page = (i, fill, draw) => {
    ctx.save();
    ctx.beginPath();
    ctx.rect(i * WIDE, 0, WIDE, TALL);
    ctx.clip();
    ctx.translate(i * WIDE, 0);
    ctx.fillStyle = fill;
    ctx.fillRect(0, 0, WIDE, TALL);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    draw();
    ctx.restore();
  };
  const text = (words, y, size, fill, font = '900', most = 290) => {
    ctx.font = `${font} ${size}px "Arial Black", Arial, sans-serif`;
    ctx.fillStyle = fill;
    ctx.fillText(words, WIDE / 2, y, most);
  };
  const disc = (x, y, r, fill) => {
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  };
  page(0, '#f6c21c', () => {
    for (let i = 0; i < 14; i++) {
      ctx.fillStyle = i % 2 ? '#ffd64d' : '#f6b400';
      ctx.beginPath();
      ctx.moveTo(160, 270);
      ctx.arc(160, 270, 420, i * Math.PI / 7, (i + 1) * Math.PI / 7);
      ctx.fill();
    }
    ctx.fillStyle = '#e8a13c';
    ctx.beginPath();
    ctx.moveTo(160, 400);
    ctx.lineTo(62, 190);
    ctx.quadraticCurveTo(160, 140, 258, 190);
    ctx.fill();
    ctx.fillStyle = '#ffdf7a';
    ctx.beginPath();
    ctx.moveTo(160, 372);
    ctx.lineTo(84, 204);
    ctx.quadraticCurveTo(160, 168, 236, 204);
    ctx.fill();
    for (const [x, y] of [[128, 226], [190, 236], [156, 292]]) disc(x, y, 20, '#c8321f');
    text('SLICE', 70, 74, '#b3201a');
    text("O'CLOCK", 128, 46, '#1d1a18');
    text('always lunch somewhere', 456, 23, '#1d1a18', '700');
  });
  page(1, '#14233f', () => {
    disc(160, 210, 118, '#ff5d8f');
    disc(160, 210, 92, '#14233f');
    disc(160, 210, 66, '#ffd04a');
    disc(160, 210, 18, '#14233f');
    text('LATE', 382, 70, '#ffffff');
    text('RADIO', 442, 62, '#ffd04a');
    text('all night, all jazz', 40, 24, '#9cc3ff', '700');
  });
  page(2, '#e9e3d6', () => {
    ctx.fillStyle = '#2f7d5b';
    ctx.fillRect(0, 300, WIDE, 212);
    disc(160, 236, 82, '#f08a2c');
    ctx.fillStyle = '#2f7d5b';
    ctx.beginPath();
    ctx.ellipse(196, 146, 40, 15, -0.5, 0, Math.PI * 2);
    ctx.fill();
    text('FRESH', 62, 66, '#22392e');
    text('SQUEEZED', 376, 52, '#ffffff');
    text('MONDAYS', 428, 46, '#f7c873');
  });
  page(3, '#d8262c', () => {
    text('HONK', 96, 88, '#ffffff');
    text('IF YOU', 178, 58, '#ffe08a');
    text('LOVE', 262, 88, '#ffffff');
    text('QUIET', 350, 80, '#1a1012');
    text('Library Week', 452, 30, '#ffffff', '700');
  });
  page(4, '#1c5fae', () => {
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.roundRect(74, 52, 172, 190, 26);
    ctx.fill();
    ctx.fillStyle = '#1c5fae';
    ctx.fillRect(94, 84, 132, 70);
    disc(108, 200, 14, '#1c5fae');
    disc(212, 200, 14, '#1c5fae');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(92, 236, 32, 26);
    ctx.fillRect(196, 236, 32, 26);
    text('BUS', 338, 104, '#ffffff');
    ctx.fillStyle = '#c8202a';
    ctx.fillRect(0, 410, WIDE, 102);
    text('NO STANDING', 462, 40, '#ffffff');
  });
  page(5, '#f7f7f2', () => {
    ctx.fillStyle = '#1c5fae';
    ctx.fillRect(0, 0, WIDE, 90);
    text('Uptown', 48, 48, '#ffffff', '700');
    ctx.fillStyle = '#30363d';
    for (let y = 116; y < 490; y += 24) for (let x = 24; x < 290; x += 48) ctx.fillRect(x, y, 32, 9);
  });
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  return map;
}

// One group for all stops; the shelters break like the other things on the street
function createBusShelters(scene, sites) {
  const group = new THREE.Group(), map = texture(sheet(), uv());
  group.name = 'BusShelters';
  const metal = new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.45 });
  const pane = new THREE.MeshStandardNodeMaterial({ color: 0xb9d2d6, roughness: 0.06, metalness: 0.2, transparent: true, opacity: 0.2, depthWrite: false });
  pane.mrtNode = transparentEffectMRT;
  const lit = new THREE.MeshBasicNodeMaterial();
  lit.colorNode = map.rgb.mul(mix(0.55, 0.95, smoothstep(0.4, 1.1, cityUniforms.uInteriorGlow)));
  const plain = new THREE.MeshStandardNodeMaterial({ roughness: 0.55, metalness: 0.1 });
  plain.colorNode = map.rgb;

  const unit = new THREE.Vector3(1, 1, 1), up = new THREE.Vector3(0, 1, 0);
  const matrices = sites.map((s) => new THREE.Matrix4().compose(new THREE.Vector3(s.x, s.y, s.z), new THREE.Quaternion().setFromAxisAngle(up, s.yaw), unit));
  const add = (geometry, material, list, shadow = false) => {
    if (!list.length) return;
    const mesh = new THREE.InstancedMesh(geometry, material, list.length);
    list.forEach((matrix, i) => mesh.setMatrixAt(i, matrix));
    mesh.castShadow = shadow;
    mesh.receiveShadow = !material.isMeshBasicNodeMaterial;
    group.add(mesh);
  };
  add(frame(), metal, matrices, true);
  add(glass(), pane, matrices);
  add(signs(), plain, matrices);
  for (let i = 0; i < POSTERS; i++) add(poster(i), lit, matrices.filter((m, n) => n % POSTERS === i));

  sites.forEach((site, i) => {
    const { x, z } = site.at(SHELTER.along, SHELTER.out), { edge: e, y } = site;
    addBreakable({ kind: 'shelter', x, y, z, r: 0.42, span: SHELTER.half, ux: e.dx, uz: e.dz, height: 2.6, bodies: [{ matrices: [matrices[i]], a: [x, y, z], b: [x, y + 2.4, z], r: 0.35 }] });
  });
  scene.add(group);
  return group;
}

export { createBusShelters };
