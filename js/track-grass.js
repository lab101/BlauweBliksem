import * as THREE from 'three/webgpu';
import { hash, smoothstep } from './track-noise.js';
import { spots } from './track-scatter.js';

// A tuft of dry grass; tuft: how far up, own number. far: a third of the blades, but wider
function grassTuft(blades, seed, far) {
  const position = [], normal = [], tuft = [], index = [];
  const blade = (x, z, turn, high, dx, dz, w, own, rows) => {
    const c = Math.cos(turn), s = Math.sin(turn), first = position.length / 3, corner = (t, side, half) => {
      position.push(x + dx * t * t + c * w * half * side, high * (t - t * t * 0.12) - 0.03, z + dz * t * t + s * w * half * side);
      normal.push(dx * 0.7, 1, dz * 0.7);
      tuft.push(t, own);
    };
    rows.forEach(([t, half]) => { corner(t, -1, half); corner(t, 1, half); });
    corner(1, 0, 0);
    for (let k = 0; k + 1 < rows.length; k++) { const a = first + k * 2; index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    const top = first + rows.length * 2;
    index.push(top - 2, top - 1, top);
  };
  for (let i = 0; i < blades; i++) {
    if (far && i % 3) continue;
    const r = (n) => hash(i, n, seed), a = r(1) * 6.28, out = Math.sqrt(r(2)) * 0.2, x = Math.cos(a) * out, z = Math.sin(a) * out, high = 0.2 + r(4) ** 1.4 * 0.46, lean = 0.06 + r(5) * 0.36, way = a + (r(7) - 0.5) * 1.6;
    blade(x, z, r(3) * 6.28, high, Math.cos(way) * lean, Math.sin(way) * lean, (0.0035 + r(6) * 0.0035) * (far ? 2.3 : 1), r(8), far ? [[0, 1], [0.55, 0.8]] : [[0, 0.8], [0.35, 1], [0.7, 0.65]]);
    // Some carry an ear of seeds
    if (i % 9 || far) continue;
    const dx = Math.cos(way) * lean * 0.5, dz = Math.sin(way) * lean * 0.5, top = high + 0.22;
    blade(x, z, r(3) * 3, top, dx, dz, 0.0022, 0.9, [[0, 1], [0.6, 1]]);
    for (let k = 0; k < 7; k++) { const t = 0.74 + k * 0.035, b = k * 2.4, first = position.length / 3; for (const [ox, oy] of [[-0.004, 0], [0.004, 0], [0.012, 0.035]]) { position.push(x + dx * t * t + Math.cos(b) * ox, top * (t - t * t * 0.12) - 0.03 + oy, z + dz * t * t + Math.sin(b) * ox); normal.push(Math.cos(b) * 0.4, 1, Math.sin(b) * 0.4); tuft.push(1, 1); } index.push(first, first + 1, first + 2); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(position), 3));
  g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(normal), 3));
  g.setAttribute('tuft', new THREE.BufferAttribute(new Float32Array(tuft), 2));
  g.setIndex(index);
  return g;
}

const GRASS = { cell: 40, reach: { low: 60, medium: 95, high: 140, ultra: 190 }, field: 62, fine: 16 }; // m; how far from the road it grows thick, and from the camera in full detail

// Tufts beside the road, fewer of them further away from the camera
class DryGrass {
  constructor(ground, material) {
    this.group = new THREE.Group();
    this.reach = GRASS.reach.high;
    const { land } = ground.map, tufts = [[48, 3], [34, 8], [62, 14]].map(([blades, seed]) => [false, true].map((far) => grassTuft(blades, seed, far))), cells = new Map(), m = new THREE.Matrix4(), p = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
    for (const copy of spots(land, 0.92, 501, (x, z, r) => {
      const at = Math.round((z - land.minZ) / land.cell) * ground.columns + Math.round((x - land.minX) / land.cell), away = ground.away[at] ?? 1e3;
      if (away > GRASS.field + 40 || away < 8) return null;
      const share = ground.grass(x, z) * ground.lifts[at] * (1 - smoothstep(GRASS.field, GRASS.field + 40, away)) * 0.8 + 0.025 * ground.lifts[at];
      return r(3) < share && { size: (0.7 + r(4) * 0.75) * (0.75 + share * 0.5), kind: Math.floor(r(5) * 3) };
    })) {
      const key = `${copy.kind}_${Math.floor(copy.x / GRASS.cell)}_${Math.floor(copy.z / GRASS.cell)}`;
      if (!cells.has(key)) cells.set(key, []);
      cells.get(key).push(copy);
    }
    this.cells = [];
    for (const list of cells.values()) {
      // In any order, so that leaving out the last ones thins them evenly
      list.sort((a, b) => hash(Math.round(a.x * 100), Math.round(a.z * 100), 6) - hash(Math.round(b.x * 100), Math.round(b.z * 100), 6));
      const mesh = new THREE.InstancedMesh(tufts[list[0].kind][1], material, list.length);
      list.forEach((c, i) => mesh.setMatrixAt(i, m.compose(p.set(c.x, ground.land(c.x, c.z), c.z), q.setFromAxisAngle(up, c.turn), s.setScalar(c.size))));
      mesh.computeBoundingSphere();
      mesh.name = 'TrackGrass';
      this.group.add(mesh);
      this.cells.push({ mesh, shapes: tufts[list[0].kind], all: list.length, x: mesh.boundingSphere.center.x, z: mesh.boundingSphere.center.z });
    }
  }

  setLevel(level) { this.reach = GRASS.reach[level]; }

  update({ x, z }) {
    for (const cell of this.cells) {
      const far = Math.max(0, Math.hypot(cell.x - x, cell.z - z) - GRASS.cell * 0.7), share = 1 - smoothstep(this.reach * 0.25, this.reach, far);
      cell.mesh.visible = share > 0.01;
      cell.mesh.geometry = cell.shapes[far < GRASS.fine ? 0 : 1];
      cell.mesh.count = Math.max(1, Math.ceil(cell.all * share));
    }
  }
}

export { DryGrass };
