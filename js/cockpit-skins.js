import * as THREE from 'three/webgpu';
import { saved } from './saved.js';

// What the parts of a cabin are covered with, as small tiles: a leaning of the surface (rg), its shade (b) and how dull it is (a)
const SKIN = { plastic: 0, leather: 1, fabric: 2, carbon: 3, carpet: 4, wood: 5, brushed: 6, lining: 7 };
const TILE = [0.045, 0.052, 0.036, 0.046, 0.055, 0.34, 0.12, 0.04]; // m across a tile
const SIZE = 256, COUNT = 8;

const chance = (x, y, seed = 0) => { const s = Math.sin(x * 127.1 + y * 311.7 + seed * 74.7) * 43758.5453; return s - Math.floor(s); };
const wrap = (v, n) => ((v % n) + n) % n;
const ease = (t) => t * t * (3 - 2 * t);

// Even noise that repeats after `n` by `m` cells
function noise(u, v, n, m = n, seed = 0) {
  const x = u * n, y = v * m, i = Math.floor(x), j = Math.floor(y), a = ease(x - i), b = ease(y - j);
  const at = (p, q) => chance(wrap(i + p, n), wrap(j + q, m), seed);
  return (at(0, 0) * (1 - a) + at(1, 0) * a) * (1 - b) + (at(0, 1) * (1 - a) + at(1, 1) * a) * b;
}

// Pebbles with creases in between: 0 in a crease
function pebbles(u, v, n) {
  const x = u * n, y = v * n, i = Math.floor(x), j = Math.floor(y);
  let first = 9, second = 9;
  for (let p = -1; p <= 1; p++) for (let q = -1; q <= 1; q++) {
    const cx = wrap(i + p, n), cy = wrap(j + q, n), d = Math.hypot(i + p + 0.15 + chance(cx, cy) * 0.7 - x, j + q + 0.15 + chance(cx, cy, 5) * 0.7 - y);
    if (d < first) [first, second] = [d, first];
    else if (d < second) second = d;
  }
  return Math.min(1, (second - first) * 2.6);
}

// Each gives [height, shade, dullness]
const DRAWN = [
  (u, v) => { const h = noise(u, v, 64) * 0.6 + noise(u, v, 32, 32, 3) * 0.4; return [h * 0.5, 0.94 + h * 0.12, 0.5 + h * 0.2]; },
  (u, v) => { const h = ease(pebbles(u, v, 22)), soft = noise(u, v, 6); return [h * 0.9 + soft * 0.4, 0.7 + h * 0.3 + soft * 0.06, 0.62 - h * 0.2]; },
  (u, v) => {
    const n = 14, x = u * n, y = v * n, over = (Math.floor(x) + Math.floor(y)) % 2 === 0, a = x % 1 - 0.5, b = y % 1 - 0.5;
    const h = Math.sqrt(Math.max(0, 1 - (over ? 3.4 * a * a + b * b : a * a + 3.4 * b * b))), fibre = noise(u, v, over ? 128 : 32, over ? 32 : 128, 7);
    return [h * 1.3 + fibre * 0.2, 0.55 + h * 0.4 + fibre * 0.16 - (over ? 0 : 0.08), 0.85];
  },
  (u, v) => {
    const n = 8, x = u * n, y = v * n, over = wrap(Math.floor(x) + Math.floor(y), 4) < 2, a = (over ? y : x) % 1 - 0.5, thread = noise(u, v, over ? 16 : 256, over ? 256 : 16, 2);
    return [(1 - 3 * a * a) * 0.5, (over ? 1.25 : 0.5) + thread * 0.22 - a * a * 0.9, over ? 0.35 : 0.5];
  },
  (u, v) => { const h = noise(u, v, 80) * 0.7 + noise(u, v, 40, 40, 9) * 0.3; return [h * 2.2, 0.45 + h * 0.75, 1]; },
  (u, v) => {
    const wave = noise(u, v, 3, 5, 1) * 2.2 + noise(u, v, 6, 10, 4) * 0.5, ring = 0.5 + 0.5 * Math.sin((v * 9 + wave) * Math.PI * 2), pore = noise(u, v, 24, 220, 6);
    return [pore * 0.12, 0.62 + ring * 0.36 + pore * 0.18, 0.3 + pore * 0.2];
  },
  (u, v) => { const h = noise(u, v, 4, 240, 8) * 0.6 + noise(u, v, 10, 128, 3) * 0.4; return [h * 0.25, 0.86 + h * 0.22, 0.4 + h * 0.3]; },
  (u, v) => { const h = noise(u, v, 90) * 0.5 + noise(u, v, 45, 45, 2) * 0.5; return [h * 1.1, 0.8 + h * 0.3, 0.95]; }
];

function drawSkins() {
  const texels = new Uint8Array(SIZE * SIZE * 4 * COUNT), byte = (v) => Math.max(0, Math.min(255, Math.round(v * 255)));
  DRAWN.forEach((draw, layer) => {
    const height = new Float32Array(SIZE * SIZE), start = layer * SIZE * SIZE * 4;
    for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
      const i = y * SIZE + x, [h, shade, dull] = draw((x + 0.5) / SIZE, (y + 0.5) / SIZE);
      height[i] = h;
      texels[start + i * 4 + 2] = byte(shade / 1.5);
      texels[start + i * 4 + 3] = byte(dull);
    }
    const at = (x, y) => height[wrap(y, SIZE) * SIZE + wrap(x, SIZE)];
    for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
      const i = start + (y * SIZE + x) * 4;
      texels[i] = byte(0.5 + (at(x - 1, y) - at(x + 1, y)) * 0.5);
      texels[i + 1] = byte(0.5 + (at(x, y - 1) - at(x, y + 1)) * 0.5);
    }
  });
  return texels;
}

function skinTexture() {
  const map = new THREE.DataArrayTexture(saved('cockpit skins', drawSkins), SIZE, SIZE, COUNT);
  map.format = THREE.RGBAFormat;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.magFilter = THREE.LinearFilter;
  map.minFilter = THREE.LinearMipmapLinearFilter;
  map.generateMipmaps = true;
  map.needsUpdate = true;
  return map;
}

export { SIZE, SKIN, TILE, skinTexture };
