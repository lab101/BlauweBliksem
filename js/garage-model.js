import * as THREE from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { bar, blob, paint } from './motorcycle-model.js';

const WIDTH = 7.4, DEPTH = 1, TALL = 4.7; // m
const DOOR = { half: 2.35, height: 3.35 };
const SIGN = { width: 6.4, height: 2.7, y: TALL + 1.75 };
const BLADE = { out: 1.5, height: 4.7, y: SIGN.y + SIGN.height / 2 + 2.75, z: 1.35 }; // the sign that sticks out over the street
const NAVY = 0x171c33, EDGE = 0x2b3356, STEEL = 0x8b93a6, DARK = 0x0d0f18, YELLOW = 0xffc21a;
const PINK = 0xff2fa0, CYAN = 0x18d8ff, VIOLET = 0x8a4dff, AMBER = 0xffa012;

const box = (w, h, d, x, y, z, hex, glow) => paint(new THREE.BoxGeometry(w, h, d).translate(x, y, z), hex, glow);

// The front of the garage, facing +z with its back against a building. The doorway is open.
function garageGeometry() {
  const side = (WIDTH / 2 + DOOR.half) / 2, pillar = WIDTH / 2 - DOOR.half;
  const parts = [
    box(WIDTH, TALL - DOOR.height, DEPTH, 0, (TALL + DOOR.height) / 2, DEPTH / 2, NAVY), box(WIDTH + 0.24, 0.2, DEPTH + 0.2, 0, TALL, DEPTH / 2, EDGE),
    box(DOOR.half * 2, 0.04, DEPTH + 0.5, 0, 0.02, DEPTH / 2 + 0.25, 0x3a3e4a),
    // The board of the big sign on its legs
    box(SIGN.width, SIGN.height, 0.2, 0, SIGN.y, 0.45, DARK), box(SIGN.width + 0.14, 0.1, 0.3, 0, SIGN.y + SIGN.height / 2, 0.45, EDGE), box(SIGN.width + 0.14, 0.1, 0.3, 0, SIGN.y - SIGN.height / 2, 0.45, EDGE),
    box(0.2, BLADE.height, BLADE.out, 0, BLADE.y, BLADE.z, DARK), bar([0, TALL + 2.5, 0.45], [0, BLADE.y + 1.6, 0.45], 0.09, STEEL)
  ];
  for (const y of [-1.5, 1.5]) parts.push(bar([0, BLADE.y + y, 0.02], [0, BLADE.y + y, BLADE.z], 0.05, STEEL));
  for (let i = 0; i < 5; i++) parts.push(box(DOOR.half * 2, 0.085, 0.1, 0, DOOR.height - 0.05 - i * 0.1, DEPTH - 0.22 + (i % 2) * 0.02, STEEL)); // the rolled up door
  for (const x of [-1, 1]) {
    parts.push(
      box(pillar, DOOR.height, DEPTH, x * side, DOOR.height / 2, DEPTH / 2, NAVY), box(pillar + 0.06, 0.5, DEPTH + 0.06, x * side, 0.25, DEPTH / 2, EDGE),
      bar([x * 2.2, TALL, 0.45], [x * 2.2, SIGN.y, 0.45], 0.07, STEEL)
    );
    // Yellow and black posts beside the doorway
    for (let i = 0; i < 6; i++) parts.push(paint(new THREE.CylinderGeometry(0.1, 0.1, 0.16, 14).translate(x * (DOOR.half + 0.12), 0.08 + i * 0.16, DEPTH + 0.25), i % 2 ? DARK : YELLOW));
    // A pile of tyres
    for (let i = 0; i < 3; i++) parts.push(paint(new THREE.TorusGeometry(0.25, 0.11, 8, 18).rotateX(Math.PI / 2).translate(x * 3.32, 0.11 + i * 0.2, DEPTH + 0.42), 0x15161a));
  }
  return mergeGeometries(parts);
}

function tube(points, hex, phase, r = 0.035, closed = false) {
  const parts = [], last = closed ? points.length : points.length - 1;
  for (let i = 0; i < last; i++) parts.push(bar(points[i], points[(i + 1) % points.length], r, hex));
  for (const p of points) parts.push(blob(r, [1, 1, 1], p, hex));
  for (const part of parts) part.attributes.glow.array.fill(phase);
  return parts;
}

const frame = (x, low, high, z) => [[-x, low, z], [-x, high, z], [x, high, z], [x, low, z]];

// Neon tubes. glow holds the moment (0-1) at which a tube flashes, or -1 when it always burns.
function neonGeometry() {
  const front = DEPTH + 0.05;
  const parts = [
    ...tube(frame(DOOR.half + 0.12, 0.55, DOOR.height + 0.14, front), CYAN, -1, 0.05),
    ...tube(frame(WIDTH / 2 - 0.05, 0.55, TALL - 0.16, front + 0.02), PINK, -1, 0.045),
    ...tube(frame(SIGN.width / 2 - 0.04, SIGN.y - SIGN.height / 2 + 0.05, SIGN.y + SIGN.height / 2 - 0.05, 0.62), VIOLET, -1, 0.045, true)
  ];
  const [near, far, low, high] = [BLADE.z - BLADE.out / 2, BLADE.z + BLADE.out / 2, BLADE.y - BLADE.height / 2, BLADE.y + BLADE.height / 2];
  parts.push(...tube([[0, low, near], [0, high, near], [0, high, far], [0, low, far]], CYAN, -1, 0.11, true));
  // Arrows on the pillars that run towards the doorway
  for (const side of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      const x = side * (3.42 - i * 0.27), y = 1.95;
      parts.push(...tube([[x, y + 0.32, front], [x - side * 0.2, y, front], [x, y - 0.32, front]], AMBER, i / 3, 0.035));
    }
  }
  // Bulbs around the sign, one after the other
  const w = SIGN.width / 2 + 0.22, h = SIGN.height / 2 + 0.2, across = 14, up = 6;
  const ring = [];
  for (let i = 0; i < across; i++) ring.push([-w + 2 * w * i / across, h]);
  for (let i = 0; i < up; i++) ring.push([w, h - 2 * h * i / up]);
  for (let i = 0; i < across; i++) ring.push([w - 2 * w * i / across, -h]);
  for (let i = 0; i < up; i++) ring.push([-w, -h + 2 * h * i / up]);
  ring.forEach(([x, y], i) => {
    const bulb = blob(0.065, [1, 1, 1], [x, SIGN.y + y, 0.55], 0xffd27a);
    bulb.attributes.glow.array.fill((i % 4) / 4);
    parts.push(bulb);
  });
  return mergeGeometries(parts);
}

// Planes on one picture: the sign on the roof, the room behind the doorway and both sides of the sign that sticks out
function pictureGeometry() {
  const place = (geometry, low, high, left = 0, right = 0.75) => {
    const { uv } = geometry.attributes;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, left + uv.getX(i) * (right - left), low + uv.getY(i) * (high - low));
    return geometry;
  };
  return mergeGeometries([
    place(new THREE.PlaneGeometry(SIGN.width - 0.1, SIGN.height - 0.1).translate(0, SIGN.y, 0.56), 0.6, 1),
    place(new THREE.PlaneGeometry(DOOR.half * 2, DOOR.height).translate(0, DOOR.height / 2, 0.34), 0, 0.6),
    ...[-1, 1].map((side) => place(new THREE.PlaneGeometry(BLADE.out - 0.1, BLADE.height - 0.1).rotateY(side * Math.PI / 2).translate(side * 0.105, BLADE.y, BLADE.z), 0, 1, 0.75, 1))
  ]);
}

export { garageGeometry, neonGeometry, pictureGeometry, WIDTH, DEPTH, TALL, DOOR, SIGN };
