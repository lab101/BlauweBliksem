import * as THREE from 'three/webgpu';

const UP = new THREE.Vector3(0, 1, 0), GOLDEN = 2.39996;
const LEAF = { rough: 0.85, wear: 0, pattern: 'plant' };
const _a = new THREE.Color(), _b = new THREE.Color();

const shaded = (hex, dark) => _a.set(hex).multiplyScalar(dark);
const mixed = (from, to, t) => _a.set(from).lerp(_b.set(to), t);

// A leaf that grows from `from`, turned to `yaw`, raised to `lift` (rad) and sinking towards its tip. Seen from both
// sides. Its light leans outward from the heart of the plant, so that many leaves together look like one soft shape
function leaf(m, { from, yaw, lift, long, wide, sink = 0, steps = 2, belly = 0.45, hex, tip = hex, dark = 0.55, soft = 1, look = LEAF }) {
  const sx = Math.cos(yaw), sz = -Math.sin(yaw), rows = [];
  let [x, y, z] = from;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps, w = t === 1 ? 0 : wide / 2 * (t < belly ? 0.35 + 0.65 * t / belly : 1 - ((t - belly) / (1 - belly)) ** 2 * 0.6), pitch = lift - sink * t;
    m.paint(mixed(hex, tip, t).multiplyScalar(Math.min(1, dark + (1 - dark) * t * 1.5)), look);
    const n = [x * 1.2 * soft - Math.sin(yaw) * Math.sin(pitch) * (1.4 - soft), 0.35 + y * 0.5 * soft + Math.cos(pitch) * (1.4 - soft), z * 1.2 * soft - Math.cos(yaw) * Math.sin(pitch) * (1.4 - soft)];
    rows.push(w ? [m.corner(x - sx * w, y, z - sz * w, ...n, -w, t * long), m.corner(x + sx * w, y, z + sz * w, ...n, w, t * long)] : [m.corner(x, y, z, ...n, 0, long)]);
    const step = long / steps;
    x += Math.sin(yaw) * Math.cos(pitch) * step; y += Math.sin(pitch) * step; z += Math.cos(yaw) * Math.cos(pitch) * step;
  }
  for (let i = 0; i < steps; i++) {
    const [a, b] = rows[i], [c, d] = rows[i + 1];
    m.index.push(a, b, c, a, c, b);
    if (d !== undefined) m.index.push(b, d, c, b, c, d);
  }
}

// A thorn: one thin triangle, seen from both sides
function thorn(m, [x, y, z], [dx, dy, dz], wide = 0.0022) {
  const flat = Math.hypot(dx, dz) || 1, sx = -dz / flat * wide, sz = dx / flat * wide;
  const a = m.corner(x - sx, y, z - sz, dx, dy + 0.01, dz, 0, 0), b = m.corner(x + sx, y, z + sz, dx, dy + 0.01, dz, 0, 0), c = m.corner(x + dx, y + dy, z + dz, dx, dy + 0.01, dz, 0, 0);
  m.index.push(a, b, c, a, c, b);
}

// A bent stem along [x, y, z, r]. ring(i, t): how far out a corner lies and how far its light is turned; paint(i, t, y).
// Returns at(t, i) for what grows on it
function tube(m, path, { sides = 6, cuts = 4, ring = null, paint = null, cap = 0, across = 1 } = {}) {
  const curve = new THREE.CatmullRomCurve3(path.map(([x, y, z]) => new THREE.Vector3(x, y, z)), false, 'centripetal'), long = curve.getLength(), end = path[path.length - 1][3];
  const width = (t) => { const f = t * (path.length - 1), i = Math.min(path.length - 2, Math.floor(f)); return path[i][3] + (path[i + 1][3] - path[i][3]) * (f - i); };
  const rows = Array.from({ length: cuts + 1 }, (_, k) => ({ p: curve.getPointAt(k / cuts), way: curve.getTangentAt(k / cuts), r: width(k / cuts), t: k / cuts, shut: 0 }));
  const last = rows[cuts];
  for (let k = 1; k <= cap; k++) { const a = k / cap * 1.5; rows.push({ p: last.p.clone().addScaledVector(last.way, Math.sin(a) * end), way: last.way, r: end * Math.cos(a), t: 1, shut: Math.tan(Math.min(a, 1.4)) }); }
  // Carried along the bends, or the stem would twist where it turns upwards
  const side = new THREE.Vector3(1, 0, 0);
  if (Math.abs(rows[0].way.x) > 0.8) side.set(0, 0, 1);
  const first = m.position.length / 3, n = new THREE.Vector3();
  for (const row of rows) {
    side.addScaledVector(row.way, -side.dot(row.way)).normalize();
    row.side = side.clone();
    row.other = new THREE.Vector3().crossVectors(row.way, side);
    for (let i = 0; i <= sides; i++) {
      const a = i / sides * Math.PI * 2, { out = 1, turn = 0 } = ring ? ring(i, row.t) : {}, c = Math.cos(a) * out * row.r, s = Math.sin(a) * out * row.r;
      n.set(0, 0, 0).addScaledVector(row.side, Math.cos(a + turn)).addScaledVector(row.other, Math.sin(a + turn)).addScaledVector(row.way, row.shut);
      if (paint) paint(i, row.t, row.p.y);
      m.corner(row.p.x + row.side.x * c + row.other.x * s, row.p.y + row.side.y * c + row.other.y * s, row.p.z + row.side.z * c + row.other.z * s, n.x, n.y, n.z, i / sides * across, row.t * long + (row.shut ? row.r : 0));
    }
  }
  for (let k = 0; k + 1 < rows.length; k++) for (let i = 0; i < sides; i++) { const a = first + k * (sides + 1) + i, b = a + sides + 1; m.index.push(a, a + 1, b, a + 1, b + 1, b); }
  return {
    long,
    at: (t, a, out = 1) => {
      const row = rows[Math.round(t * cuts)], p = curve.getPointAt(t), way = curve.getTangentAt(t), dir = new THREE.Vector3().addScaledVector(row.side, Math.cos(a)).addScaledVector(row.other, Math.sin(a));
      return { p: p.addScaledVector(dir, width(t) * out), dir, way };
    },
  };
}

export { GOLDEN, LEAF, UP, leaf, mixed, shaded, thorn, tube };
