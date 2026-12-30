import * as THREE from 'three/webgpu';
import { cornersReady } from './track-model.js';
import { hash } from './track-noise.js';

const CELL = 160; // m

// Many copies of a few shapes, put together per piece of land so that each has its own baked light and only what is in
// sight is drawn. Copy: { shape, x, y, z, turn, size, tilt, tall }
function merged(name, shapes, copies, material, extra = null) {
  const cells = new Map(), group = new THREE.Group();
  for (const copy of copies) {
    const key = `${Math.floor(copy.x / CELL)}_${Math.floor(copy.z / CELL)}`;
    if (!cells.has(key)) cells.set(key, []);
    cells.get(key).push(copy);
  }
  const m = new THREE.Matrix4(), n = new THREE.Matrix3(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), s = new THREE.Vector3(), v = new THREE.Vector3();
  for (const [key, list] of cells) {
    let count = 0, long = 0;
    for (const { shape } of list) { count += shapes[shape].attributes.position.count; long += shapes[shape].index.count; }
    const names = Object.keys(shapes[0].attributes).filter((a) => a !== 'baked'), out = new THREE.BufferGeometry(), index = new Uint32Array(long), lists = {};
    for (const a of names) {
      const { itemSize, normalized, array } = shapes[0].attributes[a];
      lists[a] = new array.constructor(count * itemSize);
      out.setAttribute(a, new THREE.BufferAttribute(lists[a], itemSize, normalized));
    }
    if (extra) out.setAttribute('size', new THREE.BufferAttribute(lists.size = new Float32Array(count), 1));
    let at = 0, to = 0;
    for (const copy of list) {
      const g = shapes[copy.shape], c = g.attributes.position.count;
      m.compose(p.set(copy.x, copy.y, copy.z), q.setFromEuler(e.set(copy.tilt ?? 0, copy.turn, copy.lean ?? 0, 'YXZ')), s.set(copy.size, copy.size * (copy.tall ?? 1), copy.size));
      n.getNormalMatrix(m);
      for (const a of names) {
        const from = g.attributes[a].array, size = g.attributes[a].itemSize;
        if (a === 'position' || a === 'normal') for (let i = 0; i < c; i++) {
          v.fromArray(from, i * 3);
          if (a === 'position') v.applyMatrix4(m);
          else v.applyMatrix3(n).normalize();
          v.toArray(lists[a], (at + i) * 3);
        } else lists[a].set(from, at * size);
      }
      if (extra) lists.size.fill(extra(copy), at, at + c);
      const old = g.index.array;
      for (let i = 0; i < old.length; i++) index[to++] = old[i] + at;
      at += c;
    }
    out.setIndex(new THREE.BufferAttribute(index, 1));
    group.add(Object.assign(new THREE.Mesh(cornersReady(out), material), { name: `${name}-${key}`, castShadow: true }));
  }
  return group;
}

// Spots on a loose grid, the same each time. keep(x, z, r1, r2): whether something stands there
function spots({ minX, maxX, minZ, maxZ }, every, seed, keep) {
  const list = [];
  for (let z = minZ; z < maxZ; z += every) for (let x = minX; x < maxX; x += every) {
    const i = Math.round(x / every), k = Math.round(z / every), r = (n) => hash(i, k, seed + n);
    const px = x + r(1) * every, pz = z + r(2) * every, copy = keep(px, pz, r);
    if (copy) list.push({ x: px, z: pz, turn: r(9) * Math.PI * 2, ...copy });
  }
  return list;
}

export { merged, spots };
