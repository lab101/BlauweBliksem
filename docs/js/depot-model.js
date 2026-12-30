import * as THREE from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { FIRMS, artOf, signAt } from './brand-art.js';
import { CONCRETE, DARK, SHEETING, SHUTTER, STEEL, TARMAC, boards, brandMaterial } from './brand-boards.js';
import { buildBusWheelGeo, createBusWheelMaterial } from './bus.js';
import { BACK, BAYS, FRONT, GATE, GROUND, HALF, HIGH, NOSE, ROOF, WALK, WALL, depots } from './depot-layout.js';
import { mascot } from './depot-mascots.js';
import { LAMP, box, label, part } from './fleet-shapes.js';
import { saved } from './saved.js';

const PALE = 0xd9d6cc, YELLOW = 0xf3c21c;
const LIGHT = 60, SEEN = 1100, LIT = 240;
const DOOR_TIME = 1.3, STATES = 2; // s, gates of a depot

const block = (x0, x1, y0, y1, z0, z1, tint, kind) => box((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, x1 - x0, y1 - y0, z1 - z0, tint, kind);

function walls({ wall, band, dark }) {
  const { half, high } = GATE, parts = [], inner = FRONT - WALL;
  const faces = [[-HALF, GATE.out - half], [GATE.out + half, GATE.in - half], [GATE.in + half, HALF]];
  for (const [a, b] of faces) parts.push(block(a, b, 0.9, high, inner, FRONT, wall, SHEETING), block(a, b, 0, 0.9, inner - 0.02, FRONT + 0.05, dark, CONCRETE));
  parts.push(block(-HALF, HALF, high, HIGH, inner, FRONT, wall, SHEETING), block(-HALF, HALF, 0, HIGH, BACK, BACK + WALL, wall, SHEETING));
  for (const s of [-1, 1]) {
    const [a, b] = s > 0 ? [HALF - WALL, HALF] : [-HALF, WALL - HALF], [c, d] = s > 0 ? [HALF - 0.35, HALF] : [-HALF, 0.35 - HALF];
    parts.push(block(a, b, 0, HIGH, BACK, FRONT, wall, SHEETING), block(c, d, 0, 1.1, FRONT, -WALK, PALE, CONCRETE), block(c - 0.05, d + 0.05, 1.1, 1.2, FRONT, -WALK, dark));
    parts.push(block(s * HALF - 0.08, s * HALF + 0.08, 8.0, 8.5, BACK - 0.06, FRONT + 0.06, band));
  }
  // Bands, the edge of the roof and the roof itself
  parts.push(block(-HALF - 0.06, HALF + 0.06, 8.0, 8.5, FRONT, FRONT + 0.08, band), block(-HALF - 0.12, HALF + 0.12, HIGH, HIGH + 0.18, inner - 0.12, FRONT + 0.14, dark), block(-HALF - 0.12, HALF + 0.12, HIGH, HIGH + 0.18, BACK - 0.12, BACK + WALL + 0.12, dark));
  for (const s of [-1, 1]) parts.push(block(s * (HALF - WALL / 2) - 0.37, s * (HALF - WALL / 2) + 0.37, HIGH, HIGH + 0.18, BACK, FRONT, dark));
  parts.push(block(-HALF, HALF, ROOF - 0.25, ROOF, BACK, FRONT, 0x6c6f70, CONCRETE));
  return parts;
}

// Frames, signs, lamps and posts of the two gates
function gates({ dark }) {
  const parts = [], { half, high } = GATE;
  for (const [name, x] of [['in', GATE.in], ['out', GATE.out]]) {
    for (const s of [-1, 1]) {
      parts.push(block(x + s * (half + 0.12) - 0.16, x + s * (half + 0.12) + 0.16, 0, high + 0.28, FRONT - 0.06, FRONT + 0.14, YELLOW));
      for (let i = 0; i < 4; i++) parts.push(block(x + s * (half + 0.12) - 0.17, x + s * (half + 0.12) + 0.17, 0.35 + i, 0.75 + i, FRONT - 0.05, FRONT + 0.15, 0x17181b));
      parts.push(part(new THREE.CylinderGeometry(0.13, 0.13, 1.1, 14).translate(x + s * (half + 0.55), 0.75, FRONT + 0.75), YELLOW), part(new THREE.CylinderGeometry(0.135, 0.135, 0.16, 14).translate(x + s * (half + 0.55), 0.95, FRONT + 0.75), 0x17181b));
    }
    parts.push(block(x - half - 0.28, x + half + 0.28, high, high + 0.32, FRONT - 0.06, FRONT + 0.14, YELLOW));
    parts.push(block(x - 1.5, x + 1.5, 5.0, 6.6, FRONT, FRONT + 0.14, dark), label(2.9, 1.45, x, 5.8, FRONT + 0.15, 0, signAt(name)), block(x - 1.3, x + 1.3, 6.95, 7.05, FRONT + 0.5, FRONT + 0.62, 0xffffff, LAMP.strip), block(x - 1.4, x + 1.4, 7.05, 7.18, FRONT, FRONT + 0.68, dark));
  }
  return parts;
}

function yard({ dark, band }) {
  const parts = [block(-HALF, HALF, 0, GROUND + 0.012, FRONT, -WALK, 0x3a3b3d, TARMAC), block(-HALF + WALL, HALF - WALL, 0, GROUND + 0.012, BACK, FRONT, 0x8b8981, CONCRETE)];
  // Lines of the bays, the way in and out over the sidewalk, down to the road
  for (const x of [BAYS[0] - 1.9, (BAYS[0] + BAYS[1]) / 2, BAYS[1] + 1.9]) parts.push(block(x - 0.06, x + 0.06, 0.2, GROUND + 0.018, FRONT + 0.2, NOSE + 0.5, 0xe9e4d2, CONCRETE));
  for (const x of [GATE.in, GATE.out]) {
    parts.push(block(x - 3.6, x + 3.6, 0, GROUND + 0.014, -WALK, -0.35, 0x9a978e, CONCRETE));
    for (const s of [-1, 1]) for (let i = 0; i < 5; i++) parts.push(block(x + s * 3.3 - 0.07, x + s * 3.3 + 0.07, 0.2, GROUND + 0.02, -13.8 + i * 2, -12.8 + i * 2, YELLOW, CONCRETE));
    const ramp = new THREE.Shape();
    ramp.moveTo(0.35, 0);
    ramp.lineTo(-0.75, 0.005);
    ramp.lineTo(-0.35 + 0.7, GROUND + 0.014);
    parts.push(part(new THREE.ExtrudeGeometry(ramp, { depth: 7.2, bevelEnabled: false }).rotateY(Math.PI / 2).translate(x - 3.6, 0, 0), 0x9a978e, CONCRETE));
  }
  // The office: a door and two windows
  parts.push(block(5.0, 6.1, GROUND, 2.35, FRONT, FRONT + 0.06, dark), block(5.15, 5.95, 1.25, 2.15, FRONT + 0.05, FRONT + 0.08, 0x9fb8c4, LAMP.glass), block(4.8, 6.3, 2.75, 2.85, FRONT, FRONT + 1.0, band));
  parts.push(block(2.3, 4.5, 1.05, 2.35, FRONT, FRONT + 0.08, 0xe8e6e0), block(2.4, 3.36, 1.15, 2.25, FRONT + 0.06, FRONT + 0.1, 0x20303a, LAMP.glass), block(3.44, 4.4, 1.15, 2.25, FRONT + 0.06, FRONT + 0.1, 0x20303a, LAMP.glass));
  parts.push(label(1.5, 0.75, 5.55, 3.4, FRONT + 0.07, 0, signAt('office')), label(1.7, 0.85, 3.4, 3.4, FRONT + 0.07, 0, signAt('yard')));
  return parts;
}

// Inside: beams, strip lights, racks with crates along the back wall
function hall({ wall, band, dark }) {
  const parts = [], floor = GROUND + 0.012, crates = [0xb98d5a, wall, 0xa87b48, band, 0xc79a66, dark];
  for (let i = 0; i < 4; i++) {
    const z = FRONT - 2.2 - i * 3.4;
    parts.push(block(-HALF + WALL, HALF - WALL, ROOF - 0.65, ROOF - 0.25, z - 0.1, z + 0.1, STEEL));
    for (const x of [-10, 0, 10]) parts.push(block(x - 2.2, x + 2.2, ROOF - 0.9, ROOF - 0.78, z - 0.12, z + 0.12, 0xffffff, LAMP.strip));
  }
  for (let k = 0; k <= 4; k++) for (const z of [BACK + 0.7, BACK + 1.9]) parts.push(block(-5.5 + k * 2.75 - 0.06, -5.5 + k * 2.75 + 0.06, floor, 5, z - 0.05, z + 0.05, 0x2456a6));
  for (const y of [1.6, 3.1, 4.6]) parts.push(block(-5.55, 5.55, y - 0.12, y, BACK + 0.65, BACK + 1.95, 0xe07a24));
  const dice = (n) => { const v = Math.sin(n * 127.1) * 43758.5; return v - Math.floor(v); };
  for (let level = 0; level < 4; level++) for (let k = 0; k < 8; k++) {
    const n = level * 8 + k, w = 0.8 + dice(n) * 0.4, h = 0.6 + dice(n + 40) * 0.65, x = -4.8 + k * 1.37, y = [floor, 1.6, 3.1, 4.6][level];
    if (dice(n + 80) < 0.86) parts.push(block(x - w / 2, x + w / 2, y, y + h, BACK + 0.75, BACK + 1.85, crates[Math.floor(dice(n + 120) * crates.length)]));
  }
  for (let k = 0; k < 4; k++) parts.push(block(-4.6 + k * 2.6, -3.4 + k * 2.6, floor, floor + 0.14, BACK + 2.3, BACK + 3.4, 0x9c7443), block(-4.5 + k * 2.6, -3.5 + k * 2.6, floor + 0.14, floor + 0.7 + dice(k + 7) * 0.6, BACK + 2.4, BACK + 3.3, crates[(k * 2 + 1) % crates.length]));
  return parts;
}

function roof(firm, { dark }) {
  const parts = [...boards(firm, HIGH + 1.1, -19.6)];
  for (const s of [-1, 1]) {
    parts.push(block(s * 14.2 - 2.2, s * 14.2 + 2.2, ROOF, HIGH + 0.5, -18.8, -15.2, dark));
    for (const g of mascot(firm)) parts.push(g.scale(0.78, 0.78, 0.78).rotateY(firm === 'parcel' && s < 0 ? Math.PI : s * 0.25).translate(s * 14.2, HIGH + 0.5, -16.8));
    parts.push(block(s * 9 - 1.1, s * 9 + 1.1, ROOF, ROOF + 1.3, -27.6, -25.6, 0xb5b9ba), part(new THREE.CylinderGeometry(0.7, 0.7, 0.1, 20).translate(s * 9, ROOF + 1.35, -26.6), DARK));
    parts.push(label(12, 6, s * (HALF + 0.07), 4.6, -21.8, s * Math.PI / 2, artOf(firm)));
  }
  return parts;
}

const shell = (firm) => saved(`depot ${firm}`, () => {
  const look = FIRMS[firm];
  return mergeGeometries([...walls(look), ...gates(look), ...yard(look), ...hall(look), ...roof(firm, look), label(9.2, 4.6, 0, 5.4, FRONT + 0.07, 0, artOf(firm))]);
});

const own = (source, extra) => {
  const geometry = new THREE.BufferGeometry();
  geometry.setIndex(source.index);
  for (const [name, data] of Object.entries({ ...source.attributes, ...extra })) geometry.setAttribute(name, data);
  return geometry;
};

// The trucks that stand in front of each hall
function parkedTrucks(traffic) {
  const group = new THREE.Group(), root = new THREE.Matrix4(), one = new THREE.Object3D(), skin = createBusWheelMaterial();
  const wheels = [-1, 1].map((side) => new THREE.InstancedMesh(buildBusWheelGeo(side), skin, depots.length * BAYS.length * 2));
  depots.forEach((d, n) => {
    const spec = traffic.wheelSpecs[d.firm], count = BAYS.length, state = new Float32Array(count * 4), paint = new THREE.InstancedBufferAttribute(new Float32Array(count * 3).fill(1), 3);
    for (let i = 0; i < count; i++) state.set([-0.09, 0, 0, n * 2 + i], i * 4);
    const mesh = new THREE.InstancedMesh(own(traffic.models[d.firm], { paintColor: paint, carState: new THREE.InstancedBufferAttribute(state, 4) }), traffic.skins[d.firm], count);
    BAYS.forEach((x, i) => {
      const [wx, wz] = d.toWorld(x, NOSE - spec.zFront);
      root.makeRotationY(d.turn).setPosition(wx, GROUND + 0.012, wz);
      mesh.setMatrixAt(i, root);
      wheels.forEach((wheel, k) => [1, -1].forEach((end, e) => {
        one.position.set((k * 2 - 1) * spec.wheelX, spec.wheelRadius, end * spec.wheelZ);
        one.rotation.set(n + e, 0, 0);
        one.scale.setScalar(spec.wheelRadius / 0.5);
        one.updateMatrix();
        wheel.setMatrixAt((n * count + i) * 2 + e, one.matrix.premultiply(root));
      }));
    });
    mesh.computeBoundingSphere();
    group.add(mesh);
  });
  for (const wheel of wheels) wheel.frustumCulled = false;
  group.add(...wheels);
  group.traverse((o) => { o.castShadow = o.receiveShadow = true; });
  return { group, wheels };
}

class DepotModels {
  constructor(scene, traffic, night) {
    const material = brandMaterial(night), group = new THREE.Group();
    this.halls = depots.map((d) => {
      const mesh = new THREE.Mesh(shell(d.firm), material);
      mesh.position.set(d.x, 0, d.z);
      mesh.rotation.y = d.turn;
      mesh.castShadow = mesh.receiveShadow = true;
      group.add(mesh);
      return mesh;
    });
    const door = part(new THREE.BoxGeometry(GATE.half * 2 + 0.2, GATE.high, 0.09).translate(0, GATE.high / 2, 0), 0xb9bdbe, SHUTTER);
    this.doors = new THREE.InstancedMesh(door, material, depots.length * STATES);
    this.doors.castShadow = this.doors.receiveShadow = true;
    this.doors.frustumCulled = false;
    this.open = new Float32Array(depots.length * STATES);
    this.wanted = new Uint8Array(depots.length * STATES);
    this.pose = new THREE.Object3D();
    for (let i = 0; i < this.open.length; i++) this.hang(i);
    this.parked = parkedTrucks(traffic);
    this.lamps = [[0, 7, -3.5], [0, 6.8, -21]].map((place) => Object.assign(new THREE.PointLight(0xffe2b8, 0, 30, 1.5), { place }));
    group.add(this.doors, this.parked.group, ...this.lamps);
    scene.add(group);
  }

  hang(i) {
    const d = depots[Math.floor(i / STATES)], [x, z] = d.toWorld(i % STATES ? GATE.out : GATE.in, FRONT - WALL - 0.08);
    this.pose.position.set(x, 0.2 + this.open[i] * (GATE.high - 0.45), z);
    this.pose.rotation.y = d.turn;
    this.pose.updateMatrix();
    this.doors.setMatrixAt(i, this.pose.matrix);
    this.doors.instanceMatrix.needsUpdate = true;
  }

  // gate: 0 in, 1 out. For this frame only
  ask(n, gate) { this.wanted[n * STATES + gate] = 1; }
  opened(n, gate) { return this.open[n * STATES + gate]; }

  update(dt, player, night) {
    let nearest = null, least = LIT;
    depots.forEach((d, n) => {
      const away = Math.hypot(player.x - d.x, player.z - d.z), [x, z] = d.toLocal(player.x, player.z);
      if (away < 60) for (const [gate, at] of [[0, GATE.in], [1, GATE.out]]) if (Math.hypot(x - at, z - FRONT) < (z < FRONT ? 15 : 24)) this.ask(n, gate);
      this.halls[n].visible = away < SEEN;
      if (away < least) { least = away; nearest = d; }
    });
    for (const wheel of this.parked.wheels) wheel.visible = nearest !== null;
    for (let i = 0; i < this.open.length; i++) {
      const to = this.wanted[i], from = this.open[i];
      this.wanted[i] = 0;
      if (from === to) continue;
      this.open[i] = Math.max(0, Math.min(1, from + (to ? dt : -dt) / DOOR_TIME));
      this.hang(i);
    }
    for (const lamp of this.lamps) {
      lamp.intensity = nearest ? LIGHT * night : 0;
      if (!nearest) continue;
      const [x, z] = nearest.toWorld(lamp.place[0], lamp.place[2]);
      lamp.position.set(x, lamp.place[1], z);
      lamp.updateMatrixWorld();
    }
  }
}

export { DepotModels };
