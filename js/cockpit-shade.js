import * as THREE from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const REACH = 0.42, RAYS = 20; // m

// Ways that spread evenly over the half ball around +z, more of them straight up
const WAYS = Array.from({ length: RAYS }, (_, i) => {
  const r = Math.sqrt((i + 0.5) / RAYS), a = i * 2.39996;
  return [Math.cos(a) * r, Math.sin(a) * r, Math.sqrt(1 - r * r)];
});

// Which small cubes of the cabin have something in them
class Cubes {
  constructor(geometry) {
    geometry.computeBoundingBox();
    const { min, max } = geometry.boundingBox, size = max.clone().sub(min);
    this.cell = Math.max(0.022, Math.cbrt(size.x * size.y * size.z / 1.6e6));
    this.min = min;
    [this.nx, this.ny, this.nz] = size.toArray().map((m) => Math.ceil(m / this.cell) + 1);
    this.full = new Uint8Array(this.nx * this.ny * this.nz);
    this.fill(geometry);
  }

  at(x, y, z) {
    const { min, cell, nx, ny, nz } = this, i = Math.floor((x - min.x) / cell), j = Math.floor((y - min.y) / cell), k = Math.floor((z - min.z) / cell);
    return i < 0 || j < 0 || k < 0 || i >= nx || j >= ny || k >= nz ? -1 : (k * ny + j) * nx + i;
  }

  fill({ index, attributes: { position } }) {
    const p = position.array, list = index.array, step = this.cell * 0.7;
    for (let f = 0; f < list.length; f += 3) {
      const a = list[f] * 3, b = list[f + 1] * 3, c = list[f + 2] * 3;
      const ab = Math.hypot(p[b] - p[a], p[b + 1] - p[a + 1], p[b + 2] - p[a + 2]), ac = Math.hypot(p[c] - p[a], p[c + 1] - p[a + 1], p[c + 2] - p[a + 2]), bc = Math.hypot(p[c] - p[b], p[c + 1] - p[b + 1], p[c + 2] - p[b + 2]);
      const n = Math.ceil(Math.max(ab, ac, bc) / step);
      for (let i = 0; i <= n; i++) for (let k = 0; k <= n - i; k++) {
        const u = n ? i / n : 0, v = n ? k / n : 0, w = 1 - u - v;
        const spot = this.at(p[a] * w + p[b] * u + p[c] * v, p[a + 1] * w + p[b + 1] * u + p[c + 1] * v, p[a + 2] * w + p[b + 2] * u + p[c + 2] * v);
        if (spot >= 0) this.full[spot] = 1;
      }
    }
  }

  // 1: open all around, 0: closed in
  open(x, y, z, nx, ny, nz) {
    const { cell, full } = this, s = nz < 0 ? -1 : 1, a = -1 / (s + nz), b = nx * ny * a;
    const t = [1 + s * nx * nx * a, s * b, -s * nx], u = [b, s + ny * ny * a, -ny];
    let shut = 0;
    for (const [p, q, r] of WAYS) {
      const dx = t[0] * p + u[0] * q + nx * r, dy = t[1] * p + u[1] * q + ny * r, dz = t[2] * p + u[2] * q + nz * r;
      for (let d = cell * 1.9; d < REACH; d += cell) {
        const spot = this.at(x + dx * d, y + dy * d, z + dz * d);
        if (spot < 0) break;
        if (!full[spot]) continue;
        shut += 1 - d / REACH;
        break;
      }
    }
    return Math.max(0, 1 - shut / RAYS * 1.35);
  }
}

// Puts the parts together, darker where they close each other in. The colours are kept as roots, for the dark ones
function shaded(parts, extra = []) {
  const g = mergeGeometries(parts), { position, normal, color, finish } = g.attributes, { count } = position;
  const cubes = new Cubes(extra.length ? mergeGeometries([...parts, ...extra]) : g), tint = new Uint8Array(count * 4), look = new Uint8Array(count * 4), p = position.array, n = normal.array;
  for (let i = 0; i < count; i++) {
    for (let k = 0; k < 3; k++) tint[i * 4 + k] = Math.round(Math.sqrt(color.array[i * 3 + k]) * 255);
    tint[i * 4 + 3] = Math.round(cubes.open(p[i * 3], p[i * 3 + 1], p[i * 3 + 2], n[i * 3], n[i * 3 + 1], n[i * 3 + 2]) * 255);
    look[i * 4] = Math.round(Math.min(1, finish.array[i * 3]) * 255);
    look[i * 4 + 1] = Math.round(Math.min(1, finish.array[i * 3 + 1] / 4) * 255);
    look[i * 4 + 2] = Math.round(finish.array[i * 3 + 2] / 16 * 255);
  }
  g.deleteAttribute('color');
  g.setAttribute('tint', new THREE.BufferAttribute(tint, 4, true));
  g.setAttribute('finish', new THREE.BufferAttribute(look, 4, true));
  g.boundingBox = null;
  return g;
}

export { shaded };
