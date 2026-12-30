import * as THREE from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { bar, paint } from './motorcycle-model.js';

// A wooden deck on the street for the tables of a restaurant, in metres. Its middle is at the kerb on y = 0, +z goes
// into the road, +x along it
const LONG = 6.8, WIDE = 2.15, TOP = 0.215, HIGH = 2.75;
const LOOKS = [
  { wood: 0x9a6a3c, box: 0x7a4e2a, cap: 0xb98a56, post: 0x5a3a20, green: [0x3f7a36, 0x55923f, 0x2f6330], flower: [0xf2f0e6, 0xf2c230] },
  { wood: 0x7d7468, box: 0x24272c, cap: 0x3a3e45, post: 0x1c1e22, green: [0x2f6034, 0x3c7440, 0x26522b], flower: [0xd63a4a, 0xf07a8a] },
  { wood: 0xa87a48, box: 0x1f6a5c, cap: 0xe9dcc0, post: 0xe9dcc0, green: [0x4b8a3c, 0x6aa348, 0x38702f], flower: [0xf08a2c, 0x9a5fd0] }
];
const box = (w, h, d, x, y, z, hex, glow) => paint(new THREE.BoxGeometry(w, h, d).translate(x, y + h / 2, z), hex, glow);
const shade = (hex, by) => new THREE.Color(hex).multiplyScalar(by).getHex();
// Small round things that are never seen up close
const bud = (radius, [sx, sy, sz], [x, y, z], hex, fine) => paint(new THREE.SphereGeometry(radius, fine, fine - 2).scale(sx, sy, sz).translate(x, y, z), hex);
const noise = (i, k = 1) => { const n = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453; return n - Math.floor(n); };

// Boards along the street, with a dark gap between them, on a frame, and a ramp to the pavement
function floorShape(look) {
  const { wood } = LOOKS[look], boards = 14, wide = (WIDE - 0.04) / boards, parts = [box(LONG - 0.04, TOP - 0.03, WIDE - 0.06, 0, 0, WIDE / 2, 0x1b1713)];
  for (let i = 0; i < boards; i++) {
    const cut = -LONG / 2 + LONG * (0.25 + noise(i, look) * 0.5), z = 0.02 + wide * (i + 0.5);
    for (const [a, b, k] of [[-LONG / 2, cut, 1], [cut, LONG / 2, 2]]) {
      parts.push(box(b - a - 0.008, 0.03, wide - 0.012, (a + b) / 2, TOP - 0.03, z, shade(wood, 0.78 + noise(i, k + look * 3) * 0.4)));
      for (const x of [a + 0.06, b - 0.06]) parts.push(box(0.012, 0.002, 0.012, x, TOP, z, 0x2a2622));
    }
  }
  return mergeGeometries([...parts, box(LONG, TOP - 0.015, 0.03, 0, 0, WIDE, shade(wood, 0.7)), ...[-1, 1].map((s) => box(0.03, TOP - 0.015, WIDE, s * LONG / 2, 0, WIDE / 2, shade(wood, 0.7)))]);
}

// A trough full of green, `long` m along x, standing on the deck
function trough(look, long, seed) {
  const { box: hex, cap, green, flower } = LOOKS[look], h = 0.52, d = 0.3, parts = [box(long - 0.03, h, d - 0.03, 0, 0, 0, shade(hex, 0.55)), box(long - 0.04, 0.02, d - 0.05, 0, h, 0, 0x2a1f16)];
  for (let i = 0; i < 4; i++) for (const s of [-1, 1]) parts.push(box(long, h / 4 - 0.008, 0.02, 0, i * h / 4, s * (d / 2 - 0.01), shade(hex, 0.85 + noise(i, seed + s) * 0.3)));
  for (const s of [-1, 1]) parts.push(box(0.025, h, d, s * (long / 2 - 0.012), 0, 0, hex), box(long + 0.03, 0.03, 0.04, 0, h - 0.01, s * (d / 2), cap), box(0.04, 0.03, d + 0.04, s * long / 2, h - 0.01, 0, cap));
  const plants = Math.round(long / 0.17);
  for (let i = 0; i < plants; i++) {
    const x = ((i + 0.5) / plants - 0.5) * (long - 0.14), z = (noise(i, seed) - 0.5) * 0.1, tall = 0.16 + noise(i, seed + 3) * 0.14;
    parts.push(bud(0.08, [1, tall / 0.12, 0.95], [x, h + tall * 0.3, z], shade(green[i % 3], 0.34), 7));
    for (let k = 0; k < 13; k++) {
      const a = k * 2.4 + i, up = (k + 0.5) / 13, r = 0.05 + (1 - up) * 0.07 + noise(i * 7 + k, seed) * 0.04, y = h + 0.03 + tall * (up * 1.15 + noise(i + k * 5, seed) * 0.15);
      parts.push(paint(new THREE.SphereGeometry(0.055, 5, 3).scale(0.2, 1.4, 0.55).rotateZ(-0.35 - (1 - up) * 0.7).rotateY(-a).translate(x + Math.cos(a) * r, y, z + Math.sin(a) * r), shade(green[(i + k) % 3], 0.75 + noise(i + k, seed + 5) * 0.55)));
      if (k > 10 && noise(i + k, seed + 9) > 0.35) parts.push(bud(0.028, [1, 0.8, 1], [x + Math.cos(a) * r, y + 0.05, z + Math.sin(a) * r], flower[(i + k) % 2], 6));
    }
  }
  return mergeGeometries(parts);
}

// What a trough casts its shadow with
const troughShade = (long) => mergeGeometries([box(long + 0.03, 0.55, 0.32, 0, 0, 0, 0), box(long - 0.1, 0.2, 0.2, 0, 0.55, 0, 0)]);

// Posts at the corners with strings of light between them; their feet carry reflectors
function lights(look) {
  const { post } = LOOKS[look], corners = [[-LONG / 2 + 0.07, 0.1], [LONG / 2 - 0.07, 0.1], [LONG / 2 - 0.07, WIDE - 0.08], [-LONG / 2 + 0.07, WIDE - 0.08]], bulbs = [0xffcf7a, 0xffb95a, 0xffdca0];
  const parts = corners.flatMap(([x, z]) => [box(0.075, HIGH - 0.02, 0.075, x, 0, z, post), box(0.1, 0.03, 0.1, x, HIGH - 0.03, z, shade(post, 0.8))]);
  for (const [x, z] of corners.slice(2)) for (let i = 0; i < 4; i++) parts.push(box(0.079, 0.055, 0.079, x, 0.62 + i * 0.075, z, i % 2 ? 0xf4f4ef : 0xe0531c, 0.1));
  const string = (a, b, sag, n) => {
    const at = (t) => [a[0] + (b[0] - a[0]) * t, HIGH - 0.07 - Math.sin(Math.PI * t) * sag, a[1] + (b[1] - a[1]) * t];
    for (let i = 0; i < n * 2; i++) parts.push(bar(at(i / n / 2), at((i + 1) / n / 2), 0.006, 0x17181b));
    for (let i = 0; i < n; i++) {
      const [x, y, z] = at((i + 0.5) / n);
      parts.push(box(0.022, 0.04, 0.022, x, y - 0.045, z, 0x17181b), paint(new THREE.SphereGeometry(0.036, 8, 6).scale(1, 1.25, 1).translate(x, y - 0.085, z), bulbs[i % 3], 2.6));
    }
  };
  const [a, b, c, d] = corners, mid = (p, q, t) => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
  string(a, b, 0.22, 11);
  string(d, c, 0.22, 11);
  string(a, mid(d, c, 1 / 3), 0.1, 4);
  string(mid(d, c, 1 / 3), mid(a, b, 2 / 3), 0.1, 4);
  string(mid(a, b, 2 / 3), c, 0.1, 4);
  return mergeGeometries(parts);
}

export { LOOKS, LONG, WIDE, TOP, HIGH, floorShape, trough, troughShade, lights };
