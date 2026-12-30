import * as THREE from 'three/webgpu';
import { LAMP, PAINT, box, part } from './fleet-shapes.js';
import { mix, skinPlates, steps } from './skin-plates.js';

// The rounded shell of a van. nose, tail, half: [height, metres] from low to high. round: depth of the corners seen
// from above, power: how square they are. arch: { z: [front, rear], r, y } of the wheels. waist: where its two colours
// meet. hole: { side, z: [from, to], y: [from, to] } of an opening. crown: how far the roof bulges
const smooth = (t) => t * t * (3 - 2 * t);

// A soft line through the points
function line(points) {
  return (v) => {
    if (v <= points[0][0]) return points[0][1];
    const i = points.findIndex(([at]) => at >= v);
    if (i < 0) return points.at(-1)[1];
    const p = (k) => points[Math.min(points.length - 1, Math.max(0, k))], [a, b, c, d] = [p(i - 2), p(i - 1), p(i), p(i + 1)], t = (v - b[0]) / (c[0] - b[0]), wide = c[0] - b[0];
    const slope = (q, r, s) => (s[0] === q[0] || (r[1] - q[1]) * (s[1] - r[1]) < 0 ? 0 : (s[1] - q[1]) / (s[0] - q[0]) * wide);
    const m0 = slope(a, b, c), m1 = slope(b, c, d), t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * b[1] + (t3 - 2 * t2 + t) * m0 + (3 * t2 - 2 * t3) * c[1] + (t3 - t2) * m1;
  };
}

const unique = (list) => [...new Set(list.map((v) => +v.toFixed(4)))].sort((a, b) => a - b);

function vanBody({ nose, tail, half, round, power = 3, arch, waist, crown = 0.05, above, below = PAINT, hole = null, prints }) {
  const front = line(nose), back = line(tail), wide = line(half), low = half[0][0], high = half.at(-1)[0];
  const depth = (x, y) => round * (1 - Math.max(0, 1 - Math.min(1, Math.abs(x) / wide(y)) ** power) ** (1 / power));
  const reach = (over, y) => wide(y) * Math.max(0, 1 - Math.min(1, Math.max(0, over) / round) ** power) ** (1 / power);
  const at = (x, y, z) => new THREE.Vector3(x, y, z);
  // Plates on each face; u to the right as seen from outside. On the sides that is -z on the left, +z on the right
  const faces = {
    front: skinPlates((x, y) => at(x, y, front(y) - depth(x, y))),
    rear: skinPlates((u, y) => at(-u, y, back(y) + depth(u, y))),
    left: skinPlates((u, y) => at(reach(Math.max(-u - front(y) + round, back(y) + round + u), y), y, -u)),
    right: skinPlates((u, y) => at(-reach(Math.max(u - front(y) + round, back(y) + round - u), y), y, u))
  };

  const cuts = arch.z.flatMap((z) => steps(-1, 1, 12).map((k) => z + arch.r * Math.sin(k * Math.PI / 2)));
  const edges = unique([...steps(back(waist) + round, front(waist) - round, 22), ...cuts, ...(hole?.z ?? [])]).reverse();
  const turn = steps(0, Math.PI / 2, 12), corner = turn.map((a) => Math.sin(a) ** (2 / power));
  const spots = [
    ...corner.map((k) => (y) => [k * wide(y), front(y) - depth(k * wide(y), y)]),
    ...edges.map((z) => (y) => [wide(y), Math.min(front(y) - round, Math.max(back(y) + round, z))]),
    ...[...corner].reverse().map((k) => (y) => [k * wide(y), back(y) + depth(k * wide(y), y)])
  ];
  const ring = [...spots.map((f) => ({ f, side: 1 })), ...[...spots].reverse().slice(1).map((f) => ({ f, side: -1 }))];
  const rows = unique([...steps(low, waist, 9), ...steps(waist, high, 22), ...half.map(([y]) => y), ...(hole?.y ?? [])]);
  const place = ({ f, side }, y) => {
    let up = y;
    if (y < waist) {
      const z = f(low)[1], from = Math.max(low, ...arch.z.map((a) => (Math.abs(z - a) < arch.r ? arch.y + Math.sqrt(arch.r ** 2 - (z - a) ** 2) : low)));
      up = mix(from, waist, (y - low) / (waist - low));
    }
    const [x, z] = f(up);
    return at(side * x, up, z);
  };
  const points = rows.map((y) => ring.map((spot) => place(spot, y)));
  const top = points.at(-1), middle = (front(high) + back(high)) / 2;
  for (const s of [0.86, 0.7, 0.5, 0.25, 0]) points.push(top.map((p) => at(p.x * s, high + crown * (1 - s * s), middle + (p.z - middle) * mix(1, s, smooth(1 - s)))));

  // One smooth skin, then every bit of it with its colour and its place on the lettering
  const n = ring.length, position = new Float32Array(points.length * n * 3), index = [];
  points.forEach((row, j) => row.forEach((p, i) => p.toArray(position, (j * n + i) * 3)));
  const inside = (p) => hole && Math.sign(p.x) === hole.side && p.z > hole.z[0] && p.z < hole.z[1] && p.y > hole.y[0] && p.y < hole.y[1];
  for (let j = 0; j < points.length - 1; j++) for (let i = 0; i < n - 1; i++) {
    const [a, b, c, d] = [j * n + i, j * n + i + 1, (j + 1) * n + i, (j + 1) * n + i + 1];
    if (inside(points[j][i].clone().add(points[j + 1][i + 1]).multiplyScalar(0.5))) continue;
    index.push(a, b, c, b, d, c);
  }
  const shell = new THREE.BufferGeometry();
  shell.setAttribute('position', new THREE.BufferAttribute(position, 3));
  shell.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(points.length * n * 2), 2));
  shell.setIndex(index);
  shell.computeVertexNormals();
  // The ring begins and ends at the middle of the nose
  const normals = shell.attributes.normal;
  for (let j = 0; j < points.length; j++) for (const k of [j * n, j * n + n - 1]) normals.setX(k, 0);
  const flat = shell.toNonIndexed(), p = flat.attributes.position, uv = flat.attributes.uv, groups = { above: [], below: [], aboveSheet: [], belowSheet: [] };
  const z0 = back(waist), z1 = front(waist), y0 = low, y1 = high, W = Math.max(...half.map((h) => h[1]));
  for (let t = 0; t < p.count; t += 3) {
    const mid = (get) => (p[get](t) + p[get](t + 1) + p[get](t + 2)) / 3, x = mid('getX'), y = mid('getY'), z = mid('getZ');
    const over = Math.max(z - (front(y) - round), back(y) + round - z), face = y > high ? null : over < round * 0.45 ? (x > 0 ? 'left' : 'right') : z > 0 ? 'front' : 'rear', sheet = face && prints[face];
    if (sheet) for (let k = t; k < t + 3; k++) {
      const u = face === 'left' ? (z1 - p.getZ(k)) / (z1 - z0) : face === 'right' ? (p.getZ(k) - z0) / (z1 - z0) : 0.5 + (face === 'front' ? 1 : -1) * p.getX(k) / (2 * W);
      uv.setXY(k, sheet[0] + u * sheet[2], sheet[1] + (p.getY(k) - y0) / (y1 - y0) * sheet[3]);
    }
    groups[(y < waist ? 'below' : 'above') + (sheet ? 'Sheet' : '')].push(t);
  }
  const parts = Object.entries(groups).filter(([, list]) => list.length).map(([name, list]) => {
    const some = new THREE.BufferGeometry();
    for (const key of ['position', 'normal', 'uv']) {
      const { array, itemSize } = flat.attributes[key], out = new Float32Array(list.length * 3 * itemSize);
      list.forEach((t, i) => out.set(array.subarray(t * itemSize, (t + 3) * itemSize), i * 3 * itemSize));
      some.setAttribute(key, new THREE.BufferAttribute(out, itemSize));
    }
    return part(some, name.startsWith('below') ? below : above, LAMP.none, name.endsWith('Sheet') ? [0, 0, 1, 1] : null);
  });
  // The underside, and the wells the wheels turn in
  parts.push(box(0, low + 0.1, (z0 + z1) / 2, W * 1.2, 0.16, z1 - z0 - 0.5, 0x0b0b0c, LAMP.matt));
  for (const z of arch.z) for (const side of [-1, 1]) {
    const well = new THREE.CylinderGeometry(arch.r, arch.r, 0.5, 20, 1, true, 0, Math.PI).rotateZ(Math.PI / 2).rotateX(-Math.PI / 2).translate(side * (wide(low) - 0.27), arch.y, z);
    well.index.array.reverse();
    well.attributes.normal.array.forEach((v, i, list) => { list[i] = -v; });
    parts.push(part(well, 0x0b0b0c, LAMP.matt), box(side * (wide(low) - 0.52), arch.y + arch.r / 2, z, 0.02, arch.r, arch.r * 2, 0x0b0b0c, LAMP.matt));
  }
  return { parts, ...faces, front: { ...faces.front, z: front }, rear: { ...faces.rear, z: back }, wide };
}

export { vanBody };
