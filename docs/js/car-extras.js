import * as THREE from 'three/webgpu';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { VARIETY } from './car-variety.js';
import { part } from './vehicles.js';

// The loose parts of a car: bumpers, mouldings, mud flaps and wipers in plastic, and things only some cars carry.
const PLASTIC = 9;
// part ids; the paint hides those a car doesn't have
const CARRIED = Object.fromEntries(['box', 'luggage', 'antenna', 'spoiler', 'bars', 'boards', 'canoe', 'bike', 'tyres', 'mattress', 'tree', 'ladder', 'sofa', 'basket'].map((name, i) => [name, 10 + i]));
const REACH = 0.36; // m from the tip of the car to where a bumper ends on its sides

// Heights (m) of the plastic bars at the front and the back: [bottom, top, how far out], and of the strip on the doors
const TRIMS = {
  sedan: { front: [[0.532, 0.582, 0.026], [0.285, 0.335, 0.04]], rear: [[0.445, 0.545, 0.042]], doors: [0.49, 0.53], flaps: false },
  taxi: { front: [[0.553, 0.594, 0.028], [0.29, 0.336, 0.034]], rear: [[0.45, 0.6, 0.044]], doors: [0.47, 0.515], flaps: true },
  suv: { front: [[0.385, 0.462, 0.045]], rear: [[0.49, 0.64, 0.045]], doors: [0.52, 0.575], flaps: true },
  minivan: { front: [[0.335, 0.39, 0.035]], rear: [[0.49, 0.615, 0.042]], doors: [0.47, 0.515], flaps: false },
  pickup: { front: [[0.768, 0.815, 0.036], [0.515, 0.575, 0.03]], rear: [[0.742, 0.79, 0.042], [0.525, 0.575, 0.025]], doors: [0.66, 0.715], flaps: true },
  van: { front: [[0.365, 0.41, 0.045]], rear: [], doors: [0.6, 0.67], flaps: true }
};

function grid(rows) {
  const width = rows[0].length, position = [], index = [];
  for (const row of rows) for (const p of row) position.push(...p);
  for (let j = 0; j < rows.length - 1; j++) {
    for (let i = 0; i < width - 1; i++) {
      const a = j * width + i, b = a + width;
      index.push(a, a + 1, b, a + 1, b + 1, b);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}

const bar = (bottom, top, out) => {
  const soft = Math.min(0.014, (top - bottom) * 0.3);
  return [[bottom, -0.012], [bottom + 0.002, out * 0.7], [bottom + soft, out], [top - soft, out], [top - 0.002, out * 0.7], [top, -0.012]];
};

// Where a level ray from the middle of the car leaves its body
function skin(body, from, to) {
  const { position } = body.attributes, order = body.index.array, faces = [];
  for (let i = 0; i < order.length; i += 3) {
    const t = [];
    for (let k = 0; k < 3; k++) t.push(position.getX(order[i + k]), position.getY(order[i + k]), position.getZ(order[i + k]));
    if (Math.max(t[2], t[5], t[8]) >= from && Math.min(t[2], t[5], t[8]) <= to) faces.push(t);
  }
  return (y, z0, dx, dz) => {
    let far = 0;
    for (const t of faces) {
      if (y < Math.min(t[1], t[4], t[7]) || y > Math.max(t[1], t[4], t[7])) continue;
      const cuts = [];
      for (let k = 0; k < 3; k++) {
        const a = k * 3, b = ((k + 1) % 3) * 3, rise = t[b + 1] - t[a + 1];
        if ((t[a + 1] - y) * (t[b + 1] - y) > 0 || Math.abs(rise) < 1e-7) continue;
        const s = (y - t[a + 1]) / rise;
        cuts.push([t[a] + (t[b] - t[a]) * s, t[a + 2] + (t[b + 2] - t[a + 2]) * s - z0]);
      }
      for (let i = 0; i < cuts.length; i++) {
        for (let j = i + 1; j < cuts.length; j++) {
          const [px, pz] = cuts[i], qx = cuts[j][0] - px, qz = cuts[j][1] - pz, det = dx * qz - dz * qx;
          if (Math.abs(det) < 1e-9) continue;
          const u = (px * dz - pz * dx) / det, d = (px * qz - pz * qx) / det;
          if (u >= -0.001 && u <= 1.001 && d > far) far = d;
        }
      }
    }
    return far;
  };
}

function bumper(spec, leaves, end, [bottom, top, out]) {
  const tip = end > 0 ? spec.zFront : spec.zRear, z0 = tip - end * REACH, wide = spec.halfWidth[0][1] * 0.93;
  const angles = [];
  for (let i = -9; i <= 9; i++) angles.push(Math.atan2(wide * i / 9, REACH));
  const last = angles[angles.length - 1];
  for (let i = 1; i <= 5; i++) { angles.push(last + (Math.PI / 2 - last) * i / 5); angles.unshift(-angles[angles.length - 1]); }
  return grid(bar(bottom, top, out).map(([y, push]) => {
    const row = angles.map((a, i) => {
      const dx = Math.sin(a), dz = Math.cos(a) * end, closed = i === 0 || i === angles.length - 1;
      let far = 0;
      for (let up = 0; up < 8 && !far; up++) far = leaves(Math.max(y, bottom + 0.004) + up * 0.02, z0, dx, dz);
      const d = far + (closed ? -0.012 : push);
      return [dx * d, y, z0 + dz * d];
    });
    return end > 0 ? row : row.reverse();
  }));
}

function doorStrip(spec, halfWidthAt, side, [bottom, top]) {
  const arch = spec.wheelRadius + spec.archGap + 0.09, from = spec.wheelZ - arch, to = -spec.wheelZ + arch, steps = 12;
  return grid(bar(bottom, top, 0.016).map(([y, push]) => {
    const row = [];
    for (let i = 0; i <= steps; i++) {
      const z = from + (to - from) * i / steps;
      row.push([side * (halfWidthAt(spec, z, y) + (i === 0 || i === steps ? -0.012 : push)), y, z]);
    }
    return side > 0 ? row : row.reverse();
  }));
}

const box = (w, h, d, r = 0.02) => new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2.1, h / 2.1, d / 2.1));
const rod = (a, b, r, around = 6) => {
  const from = new THREE.Vector3(...a), to = new THREE.Vector3(...b), way = to.clone().sub(from);
  return new THREE.CylinderGeometry(r, r, way.length(), around).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), way.normalize()))
    .translate((from.x + to.x) / 2, (from.y + to.y) / 2, (from.z + to.z) / 2);
};

function wipers(spec, layout) {
  const { cowl, roofFront } = spec.cabin, list = [];
  const on = (x, up) => {
    const z = cowl + (roofFront - cowl) * up;
    return [x, layout.cabinTop(layout.cabin(z), x) + 0.014, z + 0.01];
  };
  for (const x of [0.06, -0.5]) {
    list.push(rod(on(x, 0.02), on(x + 0.2, 0.13), 0.008), rod(on(x - 0.02, 0.1), on(x + 0.23, 0.14), 0.007), rod(on(x + 0.23, 0.14), on(x + 0.44, 0.19), 0.007));
  }
  return list;
}

// Everything one of these cars may carry: things on the roof, an aerial with a ball, a spoiler on the boot
function carried(spec, layout) {
  const { roofFront, roofRear, deck } = spec.cabin, list = [];
  const { loads } = VARIETY[spec.name];
  if (!loads.length) return list;
  const roof = (z, x = 0) => layout.cabinTop(layout.cabin(z), x), van = spec.cargo;
  const middle = van ? -1.1 : (roofFront + roofRear) / 2, long = van ? 2.2 : Math.min(roofFront - roofRear, 1.5);
  const y = (van ? spec.cabin.roofY[0][1] + van.rise.at(-2)[1] : roof(middle)) + 0.075;
  const add = (kind, ...geometries) => list.push(...geometries.map((g) => part(g, CARRIED[kind])));
  const block = (w, h, d, x, up, z) => new THREE.BoxGeometry(w, h, d).translate(x, y + up, middle + z);
  const pole = (a, b, r, around = 5) => rod([a[0], y + a[1], middle + a[2]], [b[0], y + b[1], middle + b[2]], r, around);
  const make = {
    box: () => [new THREE.SphereGeometry(1, 16, 9).scale(0.36, 0.17, long * 0.62).translate(0.12, y + 0.14, middle), box(0.7, 0.05, long * 1.12, 0.024).translate(0.12, y + 0.12, middle)],
    luggage: () => [box(0.5, 0.2, 0.68, 0.04).translate(0.25, y + 0.1, middle + 0.05), box(0.42, 0.24, 0.5, 0.05).translate(-0.27, y + 0.12, middle + 0.12),
      box(0.4, 0.15, 0.44, 0.03).rotateY(0.2).translate(0.22, y + 0.275, middle), pole([-0.5, 0.05, -0.24], [0.48, 0.06, -0.3], 0.055, 8)],
    boards: () => [-0.29, 0.29].map((x, i) => new THREE.SphereGeometry(1, 14, 7).scale(0.25, 0.035, 1.02 - i * 0.14).rotateX(0.03).translate(x, y + 0.04, middle + i * 0.08)),
    canoe: () => [new THREE.SphereGeometry(1, 14, 7, 0, Math.PI * 2, 0, Math.PI / 2).scale(0.4, 0.33, van ? 1.9 : 1.5).translate(0, y + 0.005, middle)],
    bike: () => {
      const low = 0.31, hub = [0.1, low, 0.5], back = [0.1, low, -0.48], pedals = [0.1, 0.27, -0.06], seat = [0.1, 0.72, -0.2], head = [0.1, 0.7, 0.32];
      return [pole(back, pedals, 0.013), pole(pedals, seat, 0.016), pole(pedals, head, 0.018), pole(seat, head, 0.016), pole(back, seat, 0.01), pole(hub, [0.1, 0.8, 0.3], 0.014),
        pole([-0.14, 0.8, 0.3], [0.34, 0.8, 0.3], 0.012)];
    },
    tyres: () => [...[0.5, -0.48].map((z) => new THREE.TorusGeometry(0.3, 0.018, 5, 18).rotateY(Math.PI / 2).translate(0.1, y + 0.31, middle + z)), block(0.1, 0.05, 0.24, 0.1, 0.76, -0.22)],
    mattress: () => [box(1.12, 0.2, van ? 1.9 : 1.75, 0.05).rotateX(0.02).translate(0, y + 0.1, middle), box(1.02, 0.12, 1.2, 0.05).rotateY(0.09).translate(0.03, y + 0.27, middle - 0.1)],
    tree: () => [[0.33, 0.7, 0.42], [0.27, 0.65, 0], [0.2, 0.62, -0.42]].map(([r, h, z]) => new THREE.ConeGeometry(r, h, 11, 1, true).rotateX(-Math.PI / 2).translate(-0.08, y + 0.24, middle + z)),
    ladder: () => [...[-0.42, -0.08].map((x) => block(0.03, 0.07, long * 1.25, x, 0.04, 0)), ...Array.from({ length: 7 }, (_, i) => block(0.34, 0.025, 0.03, -0.25, 0.04, (i / 6 - 0.5) * long * 1.1)),
      ...[0.18, 0.28, 0.38, 0.23, 0.33].map((x, i) => pole([x, i < 3 ? 0.05 : 0.135, -long * 0.62], [x, i < 3 ? 0.05 : 0.135, long * 0.6], 0.048, 7))],
    sofa: () => [box(1.1, 0.3, 0.74, 0.05).translate(0, y + 0.16, middle), box(1.1, 0.42, 0.2, 0.06).translate(0, y + 0.42, middle - 0.32), ...[-0.52, 0.52].map((x) => box(0.17, 0.26, 0.72, 0.06).translate(x, y + 0.4, middle))],
    basket: () => {
      const w = 0.54, d = long * 0.52, bars = [];
      for (const h of [0.02, 0.15]) for (const s of [-1, 1]) bars.push(pole([s * w, h, -d], [s * w, h, d], 0.013), pole([-w, h, s * d], [w, h, s * d], 0.013));
      return [...bars, ...[-0.2, 0, 0.2].map((x) => pole([x, 0.02, -d], [x, 0.02, d], 0.01)), new THREE.TorusGeometry(0.22, 0.1, 7, 18).rotateX(Math.PI / 2).translate(0.24, y + 0.12, middle - d * 0.35),
        block(0.17, 0.4, 0.33, -0.36, 0.22, d * 0.4), block(0.17, 0.4, 0.33, -0.15, 0.22, d * 0.4), block(0.5, 0.2, 0.3, 0.2, 0.12, d * 0.62)];
    }
  };
  for (const kind of loads) add(kind, ...make[kind]());
  if (loads.includes('bike')) add('tyres', ...make.tyres());
  add('bars', ...[0.33, -0.33].flatMap((s) => [block(1.12, 0.03, 0.06, 0, -0.015, s * long), ...[-0.5, 0.5].map((x) => block(0.05, 0.11, 0.07, x, -0.06, s * long))]));
  if (van) return list;
  const back = roofRear + 0.1;
  add('antenna', rod([0.32, roof(back, 0.32) - 0.01, back], [0.32, roof(back, 0.32) + 0.4, back - 0.2], 0.0045, 5),
    new THREE.SphereGeometry(0.028, 10, 8).translate(0.32, roof(back, 0.32) + 0.41, back - 0.205));
  if (spec.name === 'sedan') {
    const z = (deck + spec.zRear) / 2 - 0.08, top = layout.body(z).yE;
    add('spoiler', box(1.36, 0.03, 0.2, 0.014).rotateX(0.1).translate(0, top + 0.16, z), ...[-0.5, 0.5].map((x) => box(0.035, 0.17, 0.11, 0.012).translate(x, top + 0.075, z + 0.02)));
  }
  return list;
}

// body: the loft of the car's body; only: which carried things to build, all of them when left out
function carExtras(spec, body, layout, halfWidthAt, only = null) {
  const trims = TRIMS[spec.name];
  if (!trims) return [];
  const list = [];
  for (const [end, bars] of [[1, trims.front], [-1, trims.rear]]) {
    const tip = end > 0 ? spec.zFront : spec.zRear;
    const leaves = skin(body, Math.min(tip, tip - end * 0.8), Math.max(tip, tip - end * 0.8));
    for (const shape of bars) list.push(bumper(spec, leaves, end, shape));
  }
  for (const side of [-1, 1]) {
    list.push(doorStrip(spec, halfWidthAt, side, trims.doors));
    if (!trims.flaps) continue;
    for (const axle of [spec.wheelZ, -spec.wheelZ]) {
      list.push(box(0.24, 0.3, 0.012, 0.005).rotateX(-0.08).translate(side * (spec.wheelX - 0.01), spec.sill[1][1] - 0.02, axle - spec.wheelRadius - spec.archGap - 0.03));
    }
  }
  list.push(...wipers(spec, layout));
  return [...list.map((g) => part(g, PLASTIC)), ...carried(spec, layout).filter((g) => !only || only.includes(g.attributes.partId.getX(0)))];
}

// A car's shape without what only some of its kind carry
function plainShape(geometry) {
  const { partId } = geometry.attributes, order = geometry.index;
  if (!partId || !order) return geometry;
  const plain = geometry.clone();
  plain.setIndex([...order.array].filter((_, i) => partId.getX(order.array[i - i % 3]) < 9.5));
  const { position } = plain.attributes;
  for (let i = 0; i < position.count; i++) if (partId.getX(i) > 9.5) position.setXYZ(i, 0, 0.6, 0);
  return plain;
}

export { carExtras, plainShape, CARRIED, PLASTIC };
