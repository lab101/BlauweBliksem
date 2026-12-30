import * as THREE from 'three/webgpu';
import { piece, place } from './cockpit-parts.js';

// Softer and longer shapes for the inside of a car
const v3 = (p) => new THREE.Vector3(...p);
const line = (from, to, count) => Array.from({ length: count + 1 }, (_, i) => from + (to - from) * i / count);

function meshOf(positions, index) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

// Where a line bends sharply it is cut, so that the light shows an edge there
function runs(profile, sharp = 0.75) {
  const out = [[profile[0]]];
  for (let i = 1; i < profile.length; i++) {
    out.at(-1).push(profile[i]);
    if (i + 1 === profile.length) break;
    const [a, b, c] = [profile[i - 1], profile[i], profile[i + 1]], turn = Math.atan2(c[1] - b[1], c[0] - b[0]) - Math.atan2(b[1] - a[1], b[0] - a[0]);
    if (Math.abs(Math.atan2(Math.sin(turn), Math.cos(turn))) > sharp) out.push([profile[i]]);
  }
  return out;
}

// A line of points drawn along stations; at(point, station) gives the place of each
function sweep(profile, stations, at, hex, look = {}) {
  const positions = [], index = [];
  for (const run of runs(profile, look.sharp)) {
    const start = positions.length / 3, wide = stations.length;
    for (const p of run) for (const s of stations) positions.push(...at(p, s));
    for (let i = 0; i + 1 < run.length; i++) for (let k = 0; k + 1 < wide; k++) {
      const a = start + i * wide + k, c = a + wide;
      index.push(a, a + 1, c, c, a + 1, c + 1);
    }
  }
  return piece(meshOf(positions, index), hex, look);
}

// Across the car: a line of [z, y] from the windshield over the top to the driver and down
const acrossCar = (profile, x0, x1, hex, look = {}) => sweep(profile, line(x0, x1, look.steps ?? 40), ([z, y], x) => [x, y, z], hex, look);

// Along a side: a line of [inwards, y] from the top down. side: 1 left, -1 right
const alongSide = (profile, x, side, z0, z1, hex, look = {}) => sweep(profile, side > 0 ? line(z1, z0, look.steps ?? 28) : line(z0, z1, look.steps ?? 28), ([q, y], z) => [x - side * q, y, z], hex, look);

// A bar through points with a rounded cross section. sizes: [wide, thick] at each point; up: the way it is thick
function limb(points, sizes, hex, { up = [0, 0, 1], square = 3.2, around = 16, steps = 1, closed = true, ...look } = {}) {
  const path = points.length > 2 ? new THREE.CatmullRomCurve3(points.map(v3), false, 'centripetal') : new THREE.LineCurve3(...points.map(v3)), n = (points.length - 1) * steps;
  const positions = [], index = [], bulge = (v) => Math.sign(v) * Math.abs(v) ** (2 / square), ring = (at, x, y, w, d) => {
    for (let k = 0; k < around; k++) {
      const a = k / around * Math.PI * 2, p = bulge(Math.cos(a)) * w / 2, q = bulge(Math.sin(a)) * d / 2;
      positions.push(at.x + x.x * p + y.x * q, at.y + x.y * p + y.y * q, at.z + x.z * p + y.z * q);
    }
  };
  for (let i = 0; i <= n; i++) {
    const t = i / n, at = path.getPoint(t), way = path.getTangent(t).normalize(), x = v3(up).cross(way).normalize(), y = way.clone().cross(x);
    const j = Math.min(sizes.length - 1, t * (sizes.length - 1)), a = sizes[Math.floor(j)], b = sizes[Math.ceil(j)], f = j % 1;
    ring(at, x, y, a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f);
  }
  for (let i = 0; i < n; i++) for (let k = 0; k < around; k++) {
    const a = i * around + k, b = i * around + (k + 1) % around;
    index.push(a, b, a + around, a + around, b, b + around);
  }
  if (closed) for (const end of [0, n]) {
    const start = positions.length / 3;
    for (let k = 0; k < around; k++) positions.push(...positions.slice((end * around + k) * 3, (end * around + k) * 3 + 3));
    for (let k = 1; k + 1 < around; k++) index.push(start, ...(end ? [start + k, start + k + 1] : [start + k + 1, start + k]));
  }
  return piece(meshOf(positions, index), hex, look);
}

// A padded block: round edges, and `dent(u, v)` metres pressed into the side that faces +z (u, v: -1..1 across it)
function pillow([w, h, d], at, hex, { r = 0.03, k = 12, dent = null, turn, narrow = 0, ...look } = {}) {
  const half = [w / 2, h / 2, d / 2], R = Math.min(r, ...half.map((m) => m * 0.98)), bend = R < 0.0125 ? [0, 0.42, 1] : R < 0.024 ? [0, 0.27, 0.6, 1] : [0, 0.2, 0.42, 0.68, 1];
  const lists = half.map((m, i) => { const flat = m - R, inner = line(-flat, flat, i === 2 ? 2 : k); return [...bend.map((b) => [-flat, -(1 - b)]), ...inner.slice(1, -1).map((p) => [p, 0]), ...bend.map((b) => [flat, b])]; });
  const positions = [], normals = [], index = [];
  for (let axis = 0; axis < 3; axis++) for (const sign of [-1, 1]) {
    const [a, b] = [(axis + 1) % 3, (axis + 2) % 3], start = positions.length / 3, wide = lists[a].length;
    for (const [pb, eb] of lists[b]) for (const [pa, ea] of lists[a]) {
      const n = [0, 0, 0], p = [0, 0, 0];
      n[axis] = sign;
      n[a] = ea;
      n[b] = eb;
      const long = Math.hypot(...n);
      for (let i = 0; i < 3; i++) n[i] /= long;
      p[axis] = sign * (half[axis] - R) + n[axis] * R;
      p[a] = pa + n[a] * R;
      p[b] = pb + n[b] * R;
      if (dent && axis === 2 && sign > 0) {
        const u = p[0] / half[0], v = p[1] / half[1], e = 0.01, deep = dent(u, v);
        p[2] -= deep;
        n[0] += (dent(u + e, v) - deep) / (e * half[0]);
        n[1] += (dent(u, v + e) - deep) / (e * half[1]);
        const all = Math.hypot(...n);
        for (let i = 0; i < 3; i++) n[i] /= all;
      }
      p[0] *= 1 - narrow * (p[1] / h + 0.5);
      positions.push(...p);
      normals.push(...n);
    }
    for (let j = 0; j + 1 < lists[b].length; j++) for (let i = 0; i + 1 < wide; i++) {
      const q = start + j * wide + i, faces = [q, q + 1, q + wide, q + wide, q + 1, q + wide + 1];
      index.push(...(sign > 0 ? faces : faces.reverse()));
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  g.setIndex(index);
  return piece(place(g, at, turn), hex, look);
}

// Sewing thread along points: short stitches with gaps
function stitches(points, hex, { step = 0.0125, share = 0.62, r = 0.0013, closed = false } = {}) {
  const path = new THREE.CatmullRomCurve3(points.map(v3), closed, 'centripetal'), long = path.getLength(), n = Math.max(2, Math.round(long / step)), positions = [], index = [];
  path.arcLengthDivisions = Math.max(200, n);
  path.updateArcLengths();
  for (let i = 0; i < n; i++) {
    const a = path.getPointAt(i / n), b = path.getPointAt(Math.min(1, (i + share) / n)), way = b.clone().sub(a).normalize(), x = new THREE.Vector3(0.31, 0.83, 0.46).cross(way).normalize(), y = way.clone().cross(x), start = positions.length / 3;
    for (const p of [a, b]) for (let k = 0; k < 4; k++) { const t = k * Math.PI / 2, c = Math.cos(t) * r, s = Math.sin(t) * r; positions.push(p.x + x.x * c + y.x * s, p.y + x.y * c + y.y * s, p.z + x.z * c + y.z * s); }
    for (let k = 0; k < 4; k++) { const m = (k + 1) % 4; index.push(start + k, start + m, start + k + 4, start + k + 4, start + m, start + m + 4); }
  }
  return piece(meshOf(positions, index), hex, { gloss: 0.25 });
}

const seam = (from, to, hex, look) => stitches([from, from.map((v, i) => (v + to[i]) / 2), to], hex, look);

export { acrossCar, alongSide, limb, line, pillow, seam, stitches, sweep };
