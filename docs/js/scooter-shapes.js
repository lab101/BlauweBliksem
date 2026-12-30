import * as THREE from 'three/webgpu';

const TURN = Math.PI * 2;
const bulge = (v, square) => Math.sign(v) * Math.abs(v) ** (2 / square);

// A closed skin over rings of points
function skin(rings) {
  const around = rings[0].length, positions = [], index = [];
  const middle = (ring) => [0, 1, 2].map((k) => ring.reduce((sum, p) => sum + p[k], 0) / around);
  for (const ring of rings) for (const p of ring) positions.push(...p);
  for (let i = 0; i + 1 < rings.length; i++) {
    for (let k = 0; k < around; k++) {
      const a = i * around + k, b = i * around + (k + 1) % around;
      index.push(a, b, a + around, b, b + around, a + around);
    }
  }
  for (const end of [0, rings.length - 1]) {
    const tip = positions.length / 3;
    positions.push(...middle(rings[end]));
    for (let k = 0; k < around; k++) {
      const a = end * around + k, b = end * around + (k + 1) % around;
      index.push(tip, ...(end ? [a, b] : [b, a]));
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}

// A smooth body through stations [y, z, half width, half thickness], each across the way the body runs. `square` 2 is
// round, higher is boxier; `bow` sweeps the sides back.
function shell(stations, { square = 2.6, bow = 0, x = 0, steps = 28, around = 28 } = {}) {
  const path = new THREE.CatmullRomCurve3(stations.map(([y, z]) => new THREE.Vector3(0, y, z)), false, 'centripetal');
  const size = new THREE.CatmullRomCurve3(stations.map(([, , w, h], i) => new THREE.Vector3(w, h, i * 0.12)), false, 'centripetal');
  const rings = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps, at = path.getPoint(t), way = path.getTangent(t), { x: w, y: h } = size.getPoint(t);
    rings.push(Array.from({ length: around }, (_, k) => {
      const a = k / around * TURN, side = bulge(Math.cos(a), square), deep = bulge(Math.sin(a), square) * h - bow * side * side;
      return [x + side * w, at.y + way.z * deep, at.z - way.y * deep];
    }));
  }
  return skin(rings);
}

// A pipe through points
const pipe = (points, radius, steps = 20) => new THREE.TubeGeometry(
  new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)), false, 'centripetal'), steps, radius, 10
);

// A mudguard around an axle along x, from one angle to the other (0 is forward, up is a quarter turn)
function guard(radius, half, from, to) {
  const rings = [], steps = 26, across = 12;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps, a = from + (to - from) * t, narrow = 1 - 0.55 * Math.abs(2 * t - 1) ** 3;
    const at = (side, lift) => {
      const r = radius + lift - 0.05 * side ** 4;
      return [side * half * narrow, Math.sin(a) * r, Math.cos(a) * r];
    };
    rings.push([
      ...Array.from({ length: across + 1 }, (_, k) => at(1 - 2 * k / across, 0.006)),
      ...Array.from({ length: across + 1 }, (_, k) => at(2 * k / across - 1, -0.006))
    ]);
  }
  return skin(rings);
}

// Turned around the x axis from [radius, x] pairs
const lathe = (points, segments = 40) => (
  new THREE.LatheGeometry(points.map(([r, x]) => new THREE.Vector2(r, x)), segments).rotateZ(-Math.PI / 2)
);

export { shell, pipe, guard, lathe };
