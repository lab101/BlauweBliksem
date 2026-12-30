import * as THREE from 'three/webgpu';
import { cornersReady } from './track-model.js';
import { hash, layers, noise, smoothstep } from './track-noise.js';

// A mesh from a closed grid: `at(i, k)` gives the place, i goes around and k up
function gridMesh(around, up, at, size, closed = true) {
  const position = [], index = [], wide = closed ? around : around + 1;
  for (let k = 0; k <= up; k++) for (let i = 0; i < wide; i++) position.push(...at(i / around, k / up));
  for (let k = 0; k < up; k++) for (let i = 0; i < around; i++) {
    const a = k * wide + i, b = k * wide + (i + 1) % wide;
    index.push(a, b, a + wide, b, b + wide, a + wide);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(position), 3));
  g.setIndex(index);
  g.computeVertexNormals();
  g.setAttribute('size', new THREE.BufferAttribute(new Float32Array(position.length / 3).fill(size), 1));
  return cornersReady(g);
}

// Walls of layered stone on a skirt of rubble. tall: how high the skirt goes; top: how far the top is drawn in
function tower({ x, z, r, h, seed, kind }, ground) {
  const spire = kind === 'spire', scale = Math.max(1, h / 70), base = ground.land(x, z), skirt = spire ? 0.22 : kind === 'mesa' ? 0.42 : 0.34;
  const around = Math.min(420, Math.round(2 * Math.PI * r / (1.5 * scale))), up = Math.min(120, Math.round(h * 1.6 / (1.3 * scale)));
  const outline = (a) => {
    const c = Math.cos(a), s = Math.sin(a), wide = layers(c * 1.3 + seed * 3.1, s * 1.3 + seed, seed, 2), lobes = layers(c * 3.4 + seed, s * 3.4, seed + 1, 2);
    return 1 + (wide - 0.5) * (spire ? 0.5 : 0.95) + (lobes - 0.5) * (spire ? 0.3 : 0.42);
  };
  // How far out the wall is at a share of the height
  const wall = (t, a) => {
    const c = Math.cos(a), s = Math.sin(a), y = t * h;
    let ledges = 0;
    for (const [every, deep, k] of [[9 * scale, 0.05, 0], [3.7 * scale, 0.026, 1], [1.7 * scale, 0.012, 2]]) {
      const f = y / every + noise(c * 2 + k, s * 2 + seed, seed + 9) * 0.6, i = Math.floor(f), part = f - i;
      const from = hash(i, k, seed), to = hash(i + 1, k, seed);
      ledges += (from + (to - from) * smoothstep(0.72, 0.98, part) - 0.5) * deep;
    }
    const flutes = noise(a * r / (6 * scale), t * 1.5 + seed, seed + 4), cracks = Math.abs(noise(a * r / (11 * scale) + 5, t * 0.8, seed + 5) - 0.5);
    const lean = spire ? 0.62 - 0.34 * t + 0.1 * Math.sin(t * 7 + seed) : 0.74 - 0.1 * t;
    return lean + ledges * (spire ? 2 : 1.5) + (flutes - 0.5) * 0.1 - smoothstep(0.07, 0, cracks) * 0.075;
  };
  const rim = 0.8; // of the grid is wall, the rest the top
  const geometry = gridMesh(around, up, (i, k) => {
    const a = i * Math.PI * 2, shape = outline(a), t = Math.min(1, k / rim), high = (k - rim) / (1 - rim), edge = 1 + (layers(Math.cos(a) * 2 + seed, Math.sin(a) * 2, seed + 7, 3) - 0.5) * (spire ? 0.2 : 0.16);
    const steep = wall(t, a), rubble = 1 + (noise(a * r / (3 * scale), t * 22, seed + 6) - 0.5) * 0.09, foot = steep + (1.05 - steep) * (1 - smoothstep(0, skirt, t)) ** 1.5 * rubble + (1 - smoothstep(0, skirt * 0.4, t)) * 0.12;
    const out = high > 0 ? foot * Math.max(0, 1 - high) ** (spire ? 0.8 : 1) : foot;
    const px = x + Math.sin(a) * shape * out * r, pz = z + Math.cos(a) * shape * out * r;
    const bumps = high > 0 ? (layers(px / (9 * scale), pz / (9 * scale), seed + 8, 3) - 0.45) * 5 * scale * smoothstep(0, 0.3, high) : 0;
    // The foot follows the land
    const foot0 = k < 0.02 ? ground.land(px, pz) - 2.5 * scale : ground.land(px, pz) * (1 - smoothstep(0, skirt, t)) + base * smoothstep(0, skirt, t);
    return [px, foot0 + t * h * edge + bumps + (high > 0 && spire ? high * h * 0.05 : 0), pz];
  }, scale);
  return { geometry, reach: r };
}

// A bridge of stone that stands on both feet
function arch({ x, z, r, h, turn, seed }, ground) {
  const cos = Math.cos(turn), sin = Math.sin(turn), base = Math.min(ground.land(x - cos * r, z + sin * r), ground.land(x + cos * r, z - sin * r)) - 3;
  const geometry = gridMesh(46, 90, (i, k) => {
    const a = i * Math.PI * 2, b = k * Math.PI, along = -Math.cos(b), high = Math.sin(b) ** 0.72;
    const thick = r * (0.2 + 0.17 * Math.abs(along) ** 3) * (1 + (layers(k * 7, Math.cos(a) + 3 + seed, seed, 3) - 0.5) * 0.75);
    const layer = 1 + (hash(Math.floor(high * h / 2.6), 2, seed) - 0.5) * 0.17;
    const out = Math.cos(a) * thick * layer, side = Math.sin(a) * thick * 0.72 * layer;
    const px = along * (r + out * Math.abs(along)), py = high * h + out * high ** 0.5 * 0.8;
    return [x + cos * px + sin * side, base + py, z - sin * px + cos * side];
  }, 1);
  return { geometry, reach: r };
}

// One rough stone, r = 1 m
function stone(seed, detail = 3) {
  const g = new THREE.IcosahedronGeometry(1, detail), p = g.attributes.position, flat = Array.from({ length: 7 }, (_, i) => {
    const y = hash(i, 1, seed) * 2 - 1, a = hash(i, 2, seed) * 6.28, w = Math.sqrt(1 - y * y);
    return [Math.cos(a) * w, y, Math.sin(a) * w, 0.62 + hash(i, 3, seed) * 0.28];
  });
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    // Broken off flat on some sides
    for (const [nx, ny, nz, far] of flat) {
      const over = x * nx + y * ny + z * nz - far;
      if (over > 0) { x -= nx * over * 0.9; y -= ny * over * 0.9; z -= nz * over * 0.9; }
    }
    const rough = 1 + (noise(x * 2.4 + 9, z * 2.4 + y * 3.1 + seed, seed) - 0.5) * 0.28;
    p.setXYZ(i, x * rough, y * rough * 0.78, z * rough);
  }
  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', p);
  return weld(merged);
}

// Shares the corners that lie at the same place, so that the shape looks smooth
function weld(g) {
  const p = g.attributes.position, seen = new Map(), position = [], index = [];
  for (let i = 0; i < p.count; i++) {
    const key = `${Math.round(p.getX(i) * 1e4)},${Math.round(p.getY(i) * 1e4)},${Math.round(p.getZ(i) * 1e4)}`;
    if (!seen.has(key)) {
      seen.set(key, position.length / 3);
      position.push(p.getX(i), p.getY(i), p.getZ(i));
    }
    index.push(seen.get(key));
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(new Float32Array(position), 3));
  out.setIndex(index);
  out.computeVertexNormals();
  return out;
}

function createRocks(ground, material) {
  const group = new THREE.Group(), solid = [];
  for (const rock of ground.map.rocks) {
    const { geometry } = (rock.kind === 'arch' ? arch : tower)(rock, ground);
    const mesh = new THREE.Mesh(geometry, material);
    Object.assign(mesh, { name: `TrackRock-${rock.seed}`, castShadow: Math.hypot(rock.x - 100, rock.z + 100) < 1350 });
    group.add(mesh);
    solid.push(rock);
  }
  return { group, solid };
}

export { createRocks, stone };
