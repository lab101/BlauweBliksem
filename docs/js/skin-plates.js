import * as THREE from 'three/webgpu';
import { LAMP, part } from './fleet-shapes.js';

const DARK = 0x141518;
const mix = (a, b, t) => a + (b - a) * t;

function mesh(rows) {
  const position = [], index = [], uv = [], wide = rows[0].length;
  rows.forEach((row, j) => row.forEach((p, i) => { position.push(p.x, p.y, p.z); uv.push(i / (wide - 1), j / (rows.length - 1)); }));
  for (let j = 0; j < rows.length - 1; j++) for (let i = 0; i < wide - 1; i++) { const k = j * wide + i; index.push(k, k + 1, k + wide, k + 1, k + wide + 1, k + wide); }
  const shape = new THREE.BufferGeometry();
  shape.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  shape.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  shape.setIndex(index);
  shape.computeVertexNormals();
  return shape;
}
const steps = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => mix(a, b, i / n));

const rod = (from, to, thick, tint, lamp) => {
  const a = new THREE.Vector3(...from), b = new THREE.Vector3(...to), way = b.clone().sub(a);
  return part(new THREE.CylinderGeometry(thick, thick, way.length(), 10).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), way.clone().normalize())).translate(...a.add(b).multiplyScalar(0.5).toArray()), tint, lamp);
};
const tube = (points, thick, tint, lamp) => part(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)), false, 'catmullrom', 0.2), points.length * 6, thick, 8), tint, lamp);

function pill(w, h, d) {
  const r = Math.min(w, h) * 0.3, s = new THREE.Shape(), x = w / 2 - r, y = h / 2 - r;
  s.absarc(x, y, r, 0, Math.PI / 2);
  s.absarc(-x, y, r, Math.PI / 2, Math.PI);
  s.absarc(-x, -y, r, Math.PI, Math.PI * 1.5);
  s.absarc(x, -y, r, Math.PI * 1.5, Math.PI * 2);
  return new THREE.ExtrudeGeometry(s, { depth: d * 0.6, bevelSize: 0.012, bevelThickness: d * 0.2, bevelSegments: 3, curveSegments: 5 }).translate(0, 0, -d * 0.3);
}

// Things laid along a skin. spot(a, y): the point there, with a and y growing to the right and up as seen from outside
function skinPlates(spot) {
  const facing = (a, y) => new THREE.Vector3().crossVectors(spot(a + 0.012, y).sub(spot(a - 0.012, y)), spot(a, y + 0.012).sub(spot(a, y - 0.012))).normalize();
  const lifted = (a, y, out) => spot(a, y).addScaledVector(facing(a, y), out);

  // A plate on the skin: `out` in front of it, its edge `deep` back, corners rounded by r. lean: how far its top moves in a
  function tile(a, y, w, h, { out = 0.006, deep = 0, r = 0, lean = 0, tint = DARK, lamp, sheet } = {}) {
    const hw = w / 2, hh = h / 2, round = Math.min(r, hw, hh), fine = round > 0 ? 5 : 0, across = Math.max(2, Math.ceil(w / 0.07));
    const heights = [...new Set([...steps(-hh, -hh + round, fine || 1), ...steps(-hh + round, hh - round, Math.max(1, Math.ceil((hh - round) * 2 / 0.12))), ...steps(hh - round, hh, fine || 1)].map((v) => +v.toFixed(5)))];
    const row = (v, o) => {
      const over = Math.max(0, Math.abs(v) - (hh - round)), reach = hw - round + Math.sqrt(Math.max(0, round * round - over * over));
      return steps(-reach, reach, across).map((u) => lifted(a + u + lean * (v / h + 0.5), y + v, o));
    };
    const rows = heights.map((v) => row(v, out)), list = [part(mesh(rows), tint, lamp, sheet)];
    if (deep) {
      const back = heights.map((v) => row(v, out - deep)), ring = (r) => [...r[0], ...r.slice(1).map((l) => l.at(-1)), ...[...r.at(-1)].reverse().slice(1), ...r.slice(1, -1).map((l) => l[0]).reverse(), r[0][0]];
      list.push(part(mesh([ring(back), ring(rows)]), tint));
    }
    return list;
  }

  // Something round on the skin: rings [radius, out] from the middle to its edge
  function round(a, y, rings, tint, lamp) {
    const middle = spot(a, y), n = facing(a, y), turn = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), n);
    return part(new THREE.LatheGeometry(rings.map(([r, o]) => new THREE.Vector2(r, o)).reverse(), 22).applyQuaternion(turn).translate(middle.x, middle.y, middle.z), tint, lamp);
  }

  return { facing, lifted, tile, round };
}

export { mesh, mix, pill, rod, skinPlates, steps, tube };
