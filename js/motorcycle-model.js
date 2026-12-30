import * as THREE from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const WHEEL = 0.33, REAR = -0.66; // m
const PAINT = 0x5b2bd6, STRIPE = 0xffb21a, CHROME = 0xd5dade, DARK = 0x17181b, SEAT = 0x2a1a12;
const shade = new THREE.Color();
const up = new THREE.Vector3(0, 1, 0);

function paint(geometry, hex, glow = 0) {
  const g = geometry.index ? geometry.toNonIndexed() : geometry;
  const { count } = g.attributes.position;
  shade.set(hex);
  const colors = new Float32Array(count * 3);
  for (let i = 0; i < colors.length; i += 3) shade.toArray(colors, i);
  g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  g.setAttribute('glow', new THREE.BufferAttribute(new Float32Array(count).fill(glow), 1));
  g.deleteAttribute('uv');
  return g;
}

// A round bar from a to b
function bar(a, b, radius, hex, end = radius) {
  const from = new THREE.Vector3(...a), way = new THREE.Vector3(...b).sub(from);
  const length = way.length();
  return paint(new THREE.CylinderGeometry(end, radius, length, 10).translate(0, length / 2, 0)
    .applyQuaternion(new THREE.Quaternion().setFromUnitVectors(up, way.divideScalar(length))).translate(...a), hex);
}

const blob = (radius, [sx, sy, sz], [x, y, z], hex, glow) => paint(new THREE.SphereGeometry(radius, 16, 12).scale(sx, sy, sz).translate(x, y, z), hex, glow);

// Bikes: how far ahead the front wheel stands and where the hands and feet go (m, on the right side)
const BIKES = {
  cruiser: { front: 0.86, hand: [0.41, 1.22, 0.2], foot: [0.27, 0.4, 0.32] },
  chopper: { front: 1.16, hand: [0.31, 1.47, 0.27], foot: [0.25, 0.44, 0.52] },
  bagger: { front: 0.9, hand: [0.39, 1.16, 0.24], foot: [0.31, 0.4, 0.4] },
  bobber: { front: 0.8, hand: [0.36, 1.06, 0.34], foot: [0.25, 0.4, 0.12] }
};

const tube = (points, radius, hex) => points.slice(1).map((p, i) => bar(points[i], p, radius, hex));
const fender = (z, wide, sweep, lean, hex) => paint(new THREE.TorusGeometry(WHEEL + 0.05, wide, 8, 16, Math.PI * sweep).rotateY(-Math.PI / 2).rotateX(lean).translate(0, WHEEL, z), hex);

// A motorcycle facing +z, without its wheels. `matt`: its engine and pipes are black instead of chrome
function motorcycleGeometry({ bike = 'cruiser', paint: hex = PAINT, stripe = STRIPE, seat = SEAT, matt = false } = {}) {
  const { front, hand: [hx, hy, hz] } = BIKES[bike], metal = matt ? 0x34363a : CHROME, neck = [0, 0.93, bike === 'chopper' ? 0.56 : 0.47];
  const low = bike === 'bobber', long = bike === 'chopper', full = bike === 'bagger';
  const parts = [
    bar([0, 0.36, REAR + 0.1], [0, 0.42, 0.42], 0.045, DARK),
    bar([0, 0.42, 0.42], neck, 0.04, DARK),
    bar([0, 0.9, neck[2] - 0.04], [0, 0.62, -0.4], 0.04, DARK),
    blob(0.2, low ? [0.62, 0.6, 1.2] : long ? [0.6, 0.66, 1.45] : [0.82, 0.74, 1.55], [0, 0.84, 0.22], hex),
    blob(0.2, low ? [0.24, 0.615, 1.21] : long ? [0.2, 0.68, 1.46] : [0.3, 0.76, 1.57], [0, 0.844, 0.22], stripe),
    blob(0.2, [0.95, 0.42, low ? 1.05 : 1.35], [0, 0.72, -0.24], seat),
    paint(new THREE.BoxGeometry(0.26, 0.24, 0.42).translate(0, 0.38, 0.06), DARK),
    blob(0.1, [0.6, 1.2, 1], [0.19, 0.52, 0.1], metal),
    paint(new THREE.BoxGeometry(0.13, 0.05, 0.03).translate(0, 0.66, REAR - 0.3), 0xff2a1f, 1.2),
    fender(REAR, low ? 0.06 : 0.08, low ? 0.6 : 0.85, low ? 0.1 : 0.35, hex)
  ];
  if (!low) parts.push(blob(0.16, [0.8, 0.45, 1.1], [0, 0.78, -0.62], seat));
  if (!low && !long) parts.push(fender(front, 0.055, full ? 0.7 : 0.55, -0.7, hex));
  const lamp = [0, long ? 0.86 : 0.94, neck[2] + 0.19];
  if (full) {
    // A fairing with a screen, and hard cases
    parts.push(
      blob(0.27, [1.12, 0.78, 0.62], [0, 1.06, 0.57], hex), blob(0.27, [0.3, 0.79, 0.63], [0, 1.062, 0.572], stripe),
      paint(new THREE.CylinderGeometry(0.24, 0.29, 0.24, 14, 1, true, -Math.PI * 0.36, Math.PI * 0.72).translate(0, 1.32, 0.42), 0x20262c),
      paint(new THREE.CylinderGeometry(0.1, 0.09, 0.05, 16).rotateX(Math.PI / 2).translate(0, 1.04, 0.73), metal),
      paint(new THREE.CircleGeometry(0.085, 16).translate(0, 1.04, 0.757), 0xfff1c4, 1.6),
      blob(0.2, [1.25, 0.8, 0.95], [0, 0.98, -0.86], hex)
    );
  } else {
    parts.push(
      paint(new THREE.CylinderGeometry(low ? 0.08 : 0.1, 0.065, 0.12, 16).rotateX(Math.PI / 2).translate(...lamp), metal),
      paint(new THREE.CircleGeometry(low ? 0.066 : 0.085, 16).translate(0, lamp[1], lamp[2] + 0.065), 0xfff1c4, 1.6)
    );
  }
  if (long) parts.push(...tube([[-0.11, 0.62, -0.72], [-0.11, 1.32, -0.92], [0, 1.44, -0.95], [0.11, 1.32, -0.92], [0.11, 0.62, -0.72]], 0.014, metal), blob(0.1, [1.15, 1.7, 0.4], [0, 1.1, -0.83], seat));
  // The two cylinders of the engine, with fins
  for (const tilt of [-0.4, 0.4]) {
    parts.push(bar([0, 0.44, 0.06], [0, 0.72, 0.06 + tilt * 0.62], 0.075, metal));
    for (let i = 1; i < 5; i++) {
      parts.push(paint(new THREE.CylinderGeometry(0.105, 0.105, 0.016, 12).rotateX(Math.atan(tilt * 2.2)).translate(0, 0.44 + i * 0.055, 0.06 + tilt * 0.62 * i * 0.2), DARK));
    }
  }
  for (const side of [-1, 1]) {
    const grip = [side * hx, hy - 0.02, hz - 0.02], out = [side * (hx - 0.09), hy - 0.005, hz + 0.05];
    const rise = long ? [[side * 0.1, 1.0, 0.5], [side * 0.27, 1.2, 0.46], [side * 0.27, hy, hz + 0.09]] : low ? [[side * 0.06, 1.02, 0.44]] : [[side * 0.13, 1.0, 0.42], [side * 0.2, hy + 0.02, 0.34]];
    parts.push(
      bar([side * 0.1, WHEEL, front], [side * 0.1, 1.02, neck[2] - 0.03], 0.026, metal),
      bar([side * 0.09, WHEEL, REAR], [side * 0.1, 0.42, -0.1], 0.03, DARK),
      ...tube([...rise, out], 0.017, metal), bar(out, [grip[0] + side * 0.04, grip[1], grip[2] - 0.03], 0.027, DARK),
      bar([side * 0.14, 0.33, 0.36], [side * 0.34, 0.33, 0.36], 0.024, DARK)
    );
    if (low) parts.push(...tube([[side * 0.15, 0.36, 0.2], [side * 0.21, 0.36, 0], [side * 0.22, 0.42, -0.62]], 0.034, matt ? 0x5b4a3a : metal));
    else if (long) parts.push(...tube([[side * 0.15, 0.36, 0.2], [side * 0.21, 0.29, -0.2], [side * 0.22, 0.34, -0.7]], 0.04, metal), bar([side * 0.22, 0.34, -0.7], [side * 0.24, 0.72, -1.05], 0.04, metal, 0.052));
    else parts.push(bar([side * 0.16, 0.3, 0.2], [side * 0.2, 0.27, -0.3], 0.035, metal), bar([side * 0.2, 0.27, -0.3], [side * 0.23, 0.34, -1.02], 0.045, metal, 0.062));
    if (full) parts.push(blob(0.2, [0.62, 0.85, 1.6], [side * 0.28, 0.6, -0.7], hex), blob(0.2, [0.64, 0.12, 1.62], [side * 0.28, 0.62, -0.7], stripe));
    else if (bike === 'cruiser') parts.push(paint(new THREE.BoxGeometry(0.13, 0.26, 0.4).translate(side * 0.2, 0.56, -0.68), seat), paint(new THREE.BoxGeometry(0.014, 0.05, 0.4).translate(side * 0.27, 0.62, -0.68), stripe));
    if (!low) parts.push(blob(0.045, [0.5, 1, 1.2], [side * (hx - 0.05), hy + 0.13, hz + 0.08], metal));
  }
  return mergeGeometries(parts);
}

// Around its own axle, along x
function motorcycleWheelGeometry() {
  const parts = [
    paint(new THREE.TorusGeometry(WHEEL - 0.065, 0.065, 10, 28).rotateY(Math.PI / 2), 0x101113),
    paint(new THREE.TorusGeometry(WHEEL - 0.125, 0.016, 6, 24).rotateY(Math.PI / 2), CHROME),
    paint(new THREE.CylinderGeometry(0.045, 0.045, 0.15, 12).rotateZ(Math.PI / 2), CHROME)
  ];
  for (let i = 0; i < 8; i++) parts.push(paint(new THREE.BoxGeometry(0.014, WHEEL - 0.12, 0.014).translate(0, (WHEEL - 0.12) / 2, 0).rotateX(i * Math.PI / 4), CHROME));
  return mergeGeometries(parts);
}

export { motorcycleGeometry, motorcycleWheelGeometry, bar, blob, paint, BIKES, WHEEL, REAR };
