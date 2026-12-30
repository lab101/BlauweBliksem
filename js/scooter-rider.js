import * as THREE from 'three/webgpu';
import { buildPersonGeometry, PersonRig, PERSON_BONES as BONE } from './pedestrians.js';
import { pizzaSlice } from './pizza-model.js';
import { RED, CREAM, BLACK } from './scooter-materials.js';

const TORSO = 0, LEG = 1, SHOE = 2, ARM = 3, HAND = 4; // parts of the person; the rest is under the helmet
const JEANS = 0x1d2a44, SHOES = 0xeeeae2;
const SEAT = { y: 0.955, z: -0.23 }, GRIP = { x: 0.3, y: 1.075, z: 0.265 }, FEET = { x: 0.1, y: 0.42, z: 0.17 };
const LIMBS = [
  [1, BONE.UPPER_ARM_L, BONE.FOREARM_L, BONE.THIGH_L, BONE.SHIN_L],
  [-1, BONE.UPPER_ARM_R, BONE.FOREARM_R, BONE.THIGH_R, BONE.SHIN_R]
];

const GIRTH = 0.93;

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const tip = (angle) => new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), angle);
const angles = new THREE.Euler();

// Upright on the saddle, hands on the grips and feet on the board
class Seat {
  constructor() {
    this.rig = new PersonRig({ seed: 4, scale: 0.97, girth: GIRTH, hair: 0 });
    this.rig.yaw = 0;
    this.grips = [V(GRIP.x, GRIP.y, GRIP.z), V(-GRIP.x, GRIP.y, GRIP.z)];
    this.head = new THREE.Quaternion();
    this.back = new THREE.Quaternion();
    this.chest = V();
    this.neck = V();
    this.take({});
  }

  // look, tip, roll: the head; bend, turn: the back
  take({ look = 0, tip: down = 0, roll = 0, bend = 0, turn = 0 }) {
    const { rig, back, head, chest, neck, grips } = this;
    const pelvis = V(0, SEAT.y, SEAT.z), hips = tip(0.1);
    back.setFromEuler(angles.set(0.24 + bend, turn, 0));
    head.setFromEuler(angles.set(0.04 + down, look, roll, 'YXZ'));
    rig.jointFrom(BONE.PELVIS, BONE.CHEST, hips, pelvis, chest);
    rig.jointFrom(BONE.CHEST, BONE.HEAD, back, chest, neck);
    rig.writeBone(BONE.PELVIS, hips, pelvis);
    rig.writeBone(BONE.CHEST, back, chest);
    rig.writeBone(BONE.HEAD, head, neck);
    LIMBS.forEach(([side, upperArm, forearm, thigh], i) => {
      const shoulder = rig.jointFrom(BONE.CHEST, upperArm, back, chest, V());
      rig.limb(upperArm, forearm, shoulder, grips[i], 0.3 * rig.s, 0.325 * rig.s, V(side * 0.55, -1, -0.3), V(0, 0, 1), side * 0.14);
      const hip = rig.jointFrom(BONE.PELVIS, thigh, hips, pelvis, V());
      const ankle = rig.solveLeg(i, hip, V(side * FEET.x, FEET.y, FEET.z), side * 0.12);
      rig.writeFoot(i, ankle.clone(), new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), side * 0.12), 0);
    });
  }
}

const colorOf = (part, y, u) => {
  if (part === LEG) return JEANS;
  if (part === SHOE) return y < 0.024 ? CREAM : SHOES;
  if (part === HAND) return BLACK;
  if (part === ARM) return u > 0.86 ? BLACK : RED;
  return y < 0.93 ? JEANS : y > 1.46 ? BLACK : RED;
};

// The game's person without the head, as a plain mesh that `fit` puts in a pose
function clothing() {
  const source = buildPersonGeometry(1), { position, normal, skin, extra } = source.attributes, { array: index } = source.index;
  const rest = [], straight = [], bones = [], color = [], worn = [], shade = new THREE.Color();
  for (let t = 0; t < index.length; t += 3) {
    const part = skin.getW(index[t]);
    if (part > HAND) continue;
    const corners = [index[t], index[t + 1], index[t + 2]];
    // The lowest corner, so colours change along the rings of the body
    const low = Math.min(...corners.map((v) => position.getY(v))), along = Math.min(...corners.map((v) => extra.getZ(v)));
    shade.set(colorOf(part, low, along));
    const jacket = part === TORSO && low >= 0.93 ? 1 : 0;
    for (const v of corners) {
      rest.push(position.getX(v) + extra.getX(v) * (GIRTH - 1), position.getY(v), position.getZ(v) + extra.getY(v) * (GIRTH - 1));
      straight.push(normal.getX(v), normal.getY(v), normal.getZ(v));
      bones.push(skin.getX(v), skin.getY(v), skin.getZ(v));
      color.push(...shade);
      worn.push(position.getX(v), position.getY(v), position.getZ(v), jacket);
    }
  }
  const geometry = new THREE.BufferGeometry(), count = rest.length;
  const places = new THREE.BufferAttribute(new Float32Array(count), 3), normals = new THREE.BufferAttribute(new Float32Array(count), 3);
  places.setUsage(THREE.DynamicDrawUsage);
  normals.setUsage(THREE.DynamicDrawUsage);
  geometry.setAttribute('position', places);
  geometry.setAttribute('normal', normals);
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(color, 3));
  geometry.setAttribute('worn', new THREE.Float32BufferAttribute(worn, 4));
  const from = new Float32Array(rest), facing = new Float32Array(straight), held = new Float32Array(bones);
  const frames = [], turn = new THREE.Quaternion(), at = V(), size = V();

  function fit(pose) {
    const used = Math.floor(pose.length / 8);
    for (let b = 0; b < used; b++) {
      const o = b * 8;
      (frames[b] ??= new THREE.Matrix4()).compose(at.fromArray(pose, o + 4), turn.fromArray(pose, o), size.setScalar(pose[o + 7]));
    }
    const p = places.array, n = normals.array;
    for (let i = 0; i < count; i += 3) {
      const x = from[i], y = from[i + 1], z = from[i + 2], u = facing[i], v = facing[i + 1], w = facing[i + 2];
      const a = frames[held[i]].elements, b = frames[held[i + 1]].elements, share = held[i + 2], rest = 1 - share;
      for (let k = 0; k < 3; k++) {
        const e0 = a[k] * rest + b[k] * share, e1 = a[k + 4] * rest + b[k + 4] * share, e2 = a[k + 8] * rest + b[k + 8] * share;
        p[i + k] = e0 * x + e1 * y + e2 * z + a[k + 12] * rest + b[k + 12] * share;
        n[i + k] = e0 * u + e1 * v + e2 * w;
      }
    }
    places.needsUpdate = normals.needsUpdate = true;
  }
  return { geometry, fit };
}

// Part of a closed helmet: rounder on top, fuller at the jaw, with the chin forward. phi: around, 0 is straight ahead;
// theta: down from the top, both in radians
function cap(grow, [phi0, phi1], [theta0, theta1], around = 40, down = 28) {
  const positions = [], index = [];
  for (let i = 0; i <= down; i++) {
    const theta = theta0 + (theta1 - theta0) * i / down, low = Math.max(0, -Math.cos(theta));
    const wide = Math.sin(theta) ** (low ? 0.62 : 0.94);
    for (let k = 0; k <= around; k++) {
      const phi = phi0 + (phi1 - phi0) * k / around, ahead = Math.max(0, Math.cos(phi));
      positions.push(
        Math.sin(phi) * wide * (0.122 + grow) * (1 - 0.12 * low * ahead), Math.cos(theta) * (0.136 + grow) - low * ahead * 0.012,
        Math.cos(phi) * wide * (0.148 + grow) + low * ahead * 0.018
      );
    }
  }
  for (let i = 0; i < down; i++) {
    for (let k = 0; k < around; k++) {
      const a = i * (around + 1) + k, b = a + around + 1;
      index.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}

// A closed helmet with a dark visor, around the joint of the neck
function helmet() {
  const at = (geometry) => geometry.translate(0, 0.118, 0.007), half = Math.PI;
  return [
    ['paint', at(cap(0, [-half, half], [0.01, half * 0.8], 64)), CREAM],
    ['matt', at(cap(-0.006, [-half, half], [half * 0.72, half * 0.86], 64, 6)), BLACK],
    ['paint', at(cap(0.002, [-0.17, 0.17], [0.01, half * 0.33], 8)), RED],
    ['paint', at(cap(0.002, [half - 0.17, half + 0.17], [0.01, half * 0.8], 8)), RED],
    ['matt', at(cap(0.0025, [-1.32, 1.32], [half * 0.33, half * 0.605])), BLACK],
    ['glass', at(cap(0.006, [-1.24, 1.24], [half * 0.35, half * 0.585])), 0xffffff],
    ['matt', at(cap(0.0025, [-0.3, 0.3], [half * 0.67, half * 0.71], 10, 3)), BLACK],
    ...[-1, 1].map((side) => ['metal', at(new THREE.CylinderGeometry(0.017, 0.017, 0.01, 20).rotateZ(Math.PI / 2).translate(side * 0.125, 0.012, 0.028)), 0x45484d])
  ];
}

// clothes: their geometry; head, badge: lists of [material, geometry, colour] around the neck and the chest
function rider() {
  const seat = new Seat(), { geometry, fit } = clothing();
  fit(seat.rig.pose);
  geometry.computeBoundingSphere();
  geometry.boundingSphere.radius += 0.3;
  const badge = pizzaSlice(0.13, 0.008).rotateY(Math.PI).rotateX(-0.1).translate(0, 0.19, -0.1);
  return {
    clothes: geometry, head: helmet(), badge: [['matt', badge, null]], seat,
    pose(how) {
      seat.take(how);
      fit(seat.rig.pose);
    }
  };
}

export { rider, GRIP };
