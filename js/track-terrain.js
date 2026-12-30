import * as THREE from 'three/webgpu';
import { desert } from './track-ground.js';
import { smoothstep } from './track-noise.js';

const CHUNK = 32; // cells of the land in a piece
const ROWS = 48; // points of the path in a piece of road
const RINGS = [0, 3, 8, 16, 28, 46, 72, 110, 165, 240, 340, 470, 640, 860, 1150, 1520, 2000, 2650, 3500, 4700, 6400, 9000]; // m past the land
const AROUND = 640;

const mesh = (name, geometry, material) => Object.assign(new THREE.Mesh(geometry, material), { name });

function shape({ position, normal, index, ...others }) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(position), 3));
  if (normal) g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(normal), 3));
  for (const [name, [list, size]] of Object.entries(others)) g.setAttribute(name, new THREE.BufferAttribute(new Float32Array(list), size));
  g.setIndex(index);
  if (!normal) g.computeVertexNormals();
  return g;
}

// Grass, red earth, gravel and packed ground at a spot; also for the road's verge, so that they meet unseen
function coverAt(ground, x, z, lift, away) {
  const packed = ground.pad(x, z);
  const gravel = 1 - smoothstep(0.02, 0.5, lift);
  return [ground.grass(x, z) * smoothstep(0.15, 0.7, lift) * (1 - packed), ground.red(x, z), Math.max(gravel, packed * 0.6), packed * (away < 60 ? 0.6 : 0.2)];
}

const liftAt = (ground, x, z) => {
  const { map: { land }, columns, rows, lifts } = ground, i = Math.round((x - land.minX) / land.cell), k = Math.round((z - land.minZ) / land.cell);
  return i < 0 || k < 0 || i >= columns || k >= rows ? 1 : lifts[k * columns + i];
};

function landChunks(ground, material) {
  const { map: { land, halfWidth, verge }, columns, rows, heights, away, lifts } = ground, group = new THREE.Group(), { cell } = land;
  const h = (i, k) => heights[Math.max(0, Math.min(rows - 1, k)) * columns + Math.max(0, Math.min(columns - 1, i))];
  // Out of sight under the road, which has a surface of its own
  const under = (at, x, z) => {
    if (away[at] > 45) return 0;
    const near = ground.path.nearest(x, z, 45);
    return near && Math.abs(near.off) < ground.value(ground.side(near.off).width, near) + verge - cell * 1.5 ? 0.6 : 0;
  };
  for (let k0 = 0; k0 < rows - 1; k0 += CHUNK) for (let i0 = 0; i0 < columns - 1; i0 += CHUNK) {
    const i1 = Math.min(columns - 1, i0 + CHUNK), k1 = Math.min(rows - 1, k0 + CHUNK);
    let least = Infinity;
    for (let k = k0; k <= k1; k += 4) for (let i = i0; i <= i1; i += 4) least = Math.min(least, away[k * columns + i]);
    const step = least < 70 ? 1 : 2, position = [], normal = [], cover = [], index = [];
    const list = (from, to) => { const all = []; for (let v = from; v < to; v += step) all.push(v); all.push(to); return all; };
    const is = list(i0, i1), ks = list(k0, k1), wide = is.length;
    const add = (i, k, down) => {
      const at = k * columns + i, x = land.minX + i * cell, z = land.minZ + k * cell, nx = h(i - 1, k) - h(i + 1, k), nz = h(i, k - 1) - h(i, k + 1), long = Math.hypot(nx, 2 * cell, nz);
      position.push(x, heights[at] - down - under(at, x, z), z);
      normal.push(nx / long, 2 * cell / long, nz / long);
      cover.push(...coverAt(ground, x, z, lifts[at], away[at]));
    };
    for (const k of ks) for (const i of is) add(i, k, 0);
    for (let b = 0; b + 1 < ks.length; b++) for (let a = 0; a + 1 < wide; a++) {
      const v = b * wide + a;
      index.push(v, v + wide, v + 1, v + 1, v + wide, v + wide + 1);
    }
    // An apron down along the sides closes what gaps are left between coarse and fine
    const rim = [...is.map((i) => [i, k0]), ...ks.slice(1).map((k) => [i1, k]), ...is.slice(0, -1).reverse().map((i) => [i, k1]), ...ks.slice(1, -1).reverse().map((k) => [i0, k])];
    const from = position.length / 3;
    for (const [i, k] of rim) {
      add(i, k, 0);
      add(i, k, 1.2);
    }
    for (let r = 0; r < rim.length; r++) {
      const a = from + r * 2, b = from + (r + 1) % rim.length * 2;
      index.push(a, b, a + 1, a + 1, b, b + 1);
    }
    const piece = mesh(`TrackLand-${i0}-${k0}`, shape({ position, normal, index, cover: [cover, 4] }), material);
    group.add(piece);
  }
  return group;
}

// The desert past the land, as rings that grow
function outskirts(ground, material) {
  const { map: { land } } = ground, position = [], cover = [], index = [], wide = land.maxX - land.minX, deep = land.maxZ - land.minZ, whole = 2 * (wide + deep);
  const border = (t) => {
    let d = t * whole;
    if (d < wide) return [land.minX + d, land.minZ];
    if ((d -= wide) < deep) return [land.maxX, land.minZ + d];
    if ((d -= deep) < wide) return [land.maxX - d, land.maxZ];
    return [land.minX, land.maxZ - (d - wide)];
  };
  const cx = (land.minX + land.maxX) / 2, cz = (land.minZ + land.maxZ) / 2;
  RINGS.forEach((out, r) => {
    for (let a = 0; a < AROUND; a++) {
      const [bx, bz] = border(a / AROUND), dx = bx - cx, dz = bz - cz, long = Math.hypot(dx, dz), x = bx + dx / long * out, z = bz + dz / long * out;
      position.push(x, r ? Math.max(0.4, desert(x, z) + ground.humps(x, z)) : ground.land(x, z), z);
      cover.push(ground.grass(x, z), ground.red(x, z), 0, 0);
    }
  });
  for (let r = 0; r + 1 < RINGS.length; r++) for (let a = 0; a < AROUND; a++) {
    const v = r * AROUND + a, w = r * AROUND + (a + 1) % AROUND;
    index.push(v, w, v + AROUND, w, w + AROUND, v + AROUND);
  }
  return mesh('TrackOutskirts', shape({ position, index, cover: [cover, 4] }), material);
}

// Asphalt, kerbs and verge in one surface, cut into pieces along the lap
function roadPieces(ground, line, material) {
  const { path, map: { verge, kerb }, sides } = ground, { points, count } = path, group = new THREE.Group();
  const rows = points.map((p, i) => {
    const list = [];
    for (const { side, width, kerbs } of [sides[1], sides[0]]) {
      const w = width[i], outs = [0.55, 0.999, 1].map((t) => w * t).concat([0.012, kerb.width * 0.35, kerb.width * 0.82, kerb.width, 2.4, 4.2, verge].map((v) => w + v));
      const half = outs.map((out) => ({ off: out * side, over: out - w, kerb: kerbs[i] }));
      list.push(...(side < 0 ? half.reverse() : [{ off: 0, over: -w, kerb: 0 }, ...half]));
    }
    return list.map(({ off, over, kerb: k }) => {
      const x = p.x + p.tz * off, z = p.z - p.tx * off, near = { ...p, off };
      const y = over >= verge ? ground.land(x, z) - 0.05 : ground.road(near, x, z);
      return { x, y, z, road: [off, p.s, over, off - line[i]], kerb: k, cover: coverAt(ground, x, z, over < 0 ? 0 : liftAt(ground, x, z), 0) };
    });
  });
  const wide = rows[0].length;
  // Smooth over the pieces: from the neighbours in both directions
  const normalAt = (i, a) => {
    const row = rows[i], l = row[Math.max(0, a - 1)], r = row[Math.min(wide - 1, a + 1)], b = rows[(i + count - 1) % count][a], f = rows[(i + 1) % count][a];
    const ux = f.x - b.x, uy = f.y - b.y, uz = f.z - b.z, vx = r.x - l.x, vy = r.y - l.y, vz = r.z - l.z;
    const n = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx], long = Math.hypot(...n) * Math.sign(n[1]) || 1;
    return n.map((v) => v / long);
  };
  for (let from = 0; from < count; from += ROWS) {
    const to = Math.min(count, from + ROWS), position = [], normal = [], road = [], cover = [], kerbs = [], index = [];
    for (let i = from; i <= to; i++) for (let a = 0; a < wide; a++) {
      const v = rows[i % count][a];
      position.push(v.x, v.y, v.z);
      normal.push(...normalAt(i % count, a));
      road.push(v.road[0], i === count ? path.length : v.road[1], v.road[2], v.road[3]);
      cover.push(...v.cover);
      kerbs.push(v.kerb);
    }
    for (let i = 0; i < to - from; i++) for (let a = 0; a + 1 < wide; a++) {
      const v = i * wide + a;
      index.push(v, v + wide, v + 1, v + 1, v + wide, v + wide + 1);
    }
    // Facing up whichever way the offsets run
    const [p0, p1, p2] = [0, wide, 1].map((k) => position.slice(k * 3, k * 3 + 3));
    if ((p1[2] - p0[2]) * (p2[0] - p0[0]) - (p1[0] - p0[0]) * (p2[2] - p0[2]) < 0) for (let k = 0; k < index.length; k += 3) [index[k + 1], index[k + 2]] = [index[k + 2], index[k + 1]];
    group.add(mesh(`TrackRoad-${from}`, shape({ position, normal, index, road: [road, 4], cover: [cover, 4], kerb: [kerbs, 1] }), material));
  }
  return group;
}

export { landChunks, outskirts, roadPieces };
