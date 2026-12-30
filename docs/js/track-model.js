import * as THREE from 'three/webgpu';
import { PATTERN } from './track-materials.js';

const _p = new THREE.Vector3(), _n = new THREE.Vector3(), _e = new THREE.Euler(), _color = new THREE.Color();
const byte = (v) => Math.round(Math.max(0, Math.min(1, v)) * 255);

// Shapes put together into one mesh. Each corner carries its own colour and finish, and large faces are cut up finely
// enough for the baked light of their corners
class Model {
  constructor() {
    Object.assign(this, { position: [], normal: [], uv: [], tint: [], finish: [], index: [], matrix: new THREE.Matrix4(), turn: new THREE.Matrix3() });
    this.paint(0x888888);
  }

  // How what follows looks
  paint(color, { rough = 0.8, metal = 0, wear = 0.35, pattern = 'plain' } = {}) {
    _color.set(color);
    this.ink = [byte(Math.sqrt(_color.r)), byte(Math.sqrt(_color.g)), byte(Math.sqrt(_color.b)), 255];
    this.look = [byte(rough), byte(metal), byte(wear), byte(PATTERN[pattern] / 8)];
    return this;
  }

  // Builds something at another place, turned around y and then tilted
  at(x, y, z, build, { ry = 0, rx = 0, rz = 0, scale = 1 } = {}) {
    const { matrix, turn } = this;
    this.matrix = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(_e.set(rx, ry, rz, 'YXZ')), new THREE.Vector3().setScalar(scale)).premultiply(matrix);
    this.turn = new THREE.Matrix3().getNormalMatrix(this.matrix);
    build(this);
    Object.assign(this, { matrix, turn });
    return this;
  }

  corner(x, y, z, nx, ny, nz, u, v) {
    _p.set(x, y, z).applyMatrix4(this.matrix);
    _n.set(nx, ny, nz).applyMatrix3(this.turn).normalize();
    this.position.push(_p.x, _p.y, _p.z);
    this.normal.push(_n.x, _n.y, _n.z);
    this.uv.push(u, v);
    this.tint.push(...this.ink);
    this.finish.push(...this.look);
    return this.position.length / 3 - 1;
  }

  // From a corner along two sides, seen from where `along` x `up` points to
  face(from, along, up, { fine = 2.5, uv = null } = {}) {
    const long = Math.hypot(...along), high = Math.hypot(...up), a = Math.max(1, Math.ceil(long / fine)), b = Math.max(1, Math.ceil(high / fine));
    const n = [along[1] * up[2] - along[2] * up[1], along[2] * up[0] - along[0] * up[2], along[0] * up[1] - along[1] * up[0]], first = this.position.length / 3;
    for (let k = 0; k <= b; k++) for (let i = 0; i <= a; i++) {
      const s = i / a, t = k / b;
      this.corner(...[0, 1, 2].map((c) => from[c] + along[c] * s + up[c] * t), ...n, uv ? uv[0] + (uv[2] - uv[0]) * s : s * long, uv ? uv[1] + (uv[3] - uv[1]) * t : t * high);
    }
    for (let k = 0; k < b; k++) for (let i = 0; i < a; i++) {
      const v = first + k * (a + 1) + i;
      this.index.push(v, v + 1, v + a + 1, v + 1, v + a + 2, v + a + 1);
    }
    return this;
  }

  // Around the middle of its base
  box(x, y, z, w, h, d, { fine, open = '' } = {}) {
    const x0 = x - w / 2, x1 = x + w / 2, z0 = z - d / 2, z1 = z + d / 2, o = { fine };
    if (!open.includes('s')) this.face([x0, y, z1], [w, 0, 0], [0, h, 0], o);
    if (!open.includes('n')) this.face([x1, y, z0], [-w, 0, 0], [0, h, 0], o);
    if (!open.includes('e')) this.face([x1, y, z1], [0, 0, -d], [0, h, 0], o);
    if (!open.includes('w')) this.face([x0, y, z0], [0, 0, d], [0, h, 0], o);
    if (!open.includes('t')) this.face([x0, y + h, z1], [w, 0, 0], [0, 0, -d], o);
    if (!open.includes('b')) this.face([x0, y, z0], [w, 0, 0], [0, 0, d], o);
    return this;
  }

  // A bar with square ends from a to b
  beam(a, b, w, h = w) {
    const d = [0, 1, 2].map((c) => b[c] - a[c]), long = Math.hypot(...d), flat = Math.hypot(d[0], d[2]);
    return this.at(...a, (m) => m.box(0, -h / 2, long / 2, w, h, long, { fine: 3 }), { ry: Math.atan2(d[0], d[2]), rx: -Math.atan2(d[1], flat) });
  }

  // Rings of points [radius, height] turned around the y axis
  lathe(profile, { sides = 14, sharp = false, from = 0, arc = Math.PI * 2, wave = null } = {}) {
    const rings = [];
    let up = 0;
    profile.forEach(([r, y], i) => {
      if (i) up += Math.hypot(r - profile[i - 1][0], y - profile[i - 1][1]);
      rings.push({ r, y, up });
    });
    const slope = (a, b) => { const long = Math.hypot(b.r - a.r, b.y - a.y) || 1; return [(b.y - a.y) / long, (a.r - b.r) / long]; };
    const row = ({ r, y, up: v }, [nr, ny]) => {
      const first = this.position.length / 3;
      for (let i = 0; i <= sides; i++) {
        const a = from + i / sides * arc, sin = Math.sin(a), cos = Math.cos(a), out = r * (wave ? wave(a) : 1);
        this.corner(sin * out, y, cos * out, sin * nr, ny, cos * nr, a * Math.max(r, 0.05), v);
      }
      return first;
    };
    const join = (a, b) => { for (let i = 0; i < sides; i++) this.index.push(a + i, a + i + 1, b + i, a + i + 1, b + i + 1, b + i); };
    if (sharp) {
      for (let k = 0; k + 1 < rings.length; k++) {
        const n = slope(rings[k], rings[k + 1]);
        join(row(rings[k], n), row(rings[k + 1], n));
      }
      return this;
    }
    let before = null;
    rings.forEach((ring, k) => {
      const a = k ? slope(rings[k - 1], ring) : null, b = k + 1 < rings.length ? slope(ring, rings[k + 1]) : null;
      const n = !a ? b : !b ? a : [a[0] + b[0], a[1] + b[1]], now = row(ring, n);
      if (before !== null) join(before, now);
      before = now;
    });
    return this;
  }

  // Round, from a to b
  pipe(a, b, r, { to = r, sides = 8, caps = false } = {}) {
    const d = [0, 1, 2].map((c) => b[c] - a[c]), long = Math.hypot(...d), cuts = Math.max(1, Math.ceil(long / 3)), profile = [];
    for (let i = 0; i <= cuts; i++) profile.push([r + (to - r) * i / cuts, long * i / cuts]);
    return this.at(...a, (m) => {
      m.lathe(profile, { sides });
      if (caps) m.lathe([[0, 0], [r, 0]], { sides, sharp: true }).lathe([[to, long], [0, long]], { sides, sharp: true });
    }, { ry: Math.atan2(d[0], d[2]), rx: Math.atan2(Math.hypot(d[0], d[2]), d[1]) });
  }

  // A tyre lying flat
  tyre(x, y, z, r, wide) {
    return this.at(x, y, z, (m) => m.lathe([[r * 0.62, 0.02], [r * 0.93, 0], [r, wide * 0.16], [r, wide * 0.84], [r * 0.93, wide], [r * 0.62, wide - 0.02]], { sides: 11 }));
  }

  get size() { return this.index.length / 3; }

  geometry() {
    const g = new THREE.BufferGeometry(), count = this.position.length / 3;
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.position), 3));
    g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(this.normal), 3));
    g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(this.uv), 2));
    g.setAttribute('tint', new THREE.BufferAttribute(new Uint8Array(this.tint), 4, true));
    g.setAttribute('finish', new THREE.BufferAttribute(new Uint8Array(this.finish), 4, true));
    g.setIndex(count > 65535 ? new THREE.BufferAttribute(new Uint32Array(this.index), 1) : new THREE.BufferAttribute(new Uint16Array(this.index), 1));
    return cornersReady(g);
  }
}

// Room for the baked light: all of the sky and nothing bounced, until it is read
function cornersReady(geometry) {
  const light = new Uint8Array(geometry.attributes.position.count * 4);
  for (let i = 3; i < light.length; i += 4) light[i] = 255;
  geometry.setAttribute('baked', new THREE.BufferAttribute(light, 4, true));
  return geometry;
}

const meshOf = (name, model, material) => Object.assign(new THREE.Mesh(model.geometry(), material), { name, castShadow: true });

export { Model, cornersReady, meshOf };
