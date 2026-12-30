import * as THREE from 'three/webgpu';
import { attribute, float, mix, positionLocal, sin, step, time, uniform, varying, vec3 } from 'three/tsl';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { mulberry32 } from './random.js';
import { around, seatRows } from './stadium-layout.js';

const TAKEN = 0.62, PITCH = 0.66, AISLE = 11.5; // share of the seats, m between people, m between the stairs
const NEAR = 38, FAR = 620, SECTIONS = 14; // m from the camera: people with arms, any people at all; parts of each half
const SHIRTS = [0x1650c8, 0x1650c8, 0xe9ecef, 0xc42a24, 0x22262d, 0xf0b51c, 0x2f8a4a, 0xe06a1c, 0x7a8894, 0x7b3fa8, 0xd98aa0, 0x5d7fa3];
const SKINS = [0xf0c8a4, 0xd9a47c, 0xb67a50, 0x8a5636, 0x5e3a24];

// part: 0 shirt, 1 skin, 2 hair and trousers; up: where it goes when the arms are thrown up
function piece(geometry, part, up = null) {
  const g = geometry.toNonIndexed(), { position } = g.attributes, raised = position.clone();
  if (up) for (let i = 0; i < position.count; i++) raised.setXYZ(i, ...up(position.getX(i), position.getY(i), position.getZ(i)));
  g.setAttribute('raised', raised);
  g.setAttribute('part', new THREE.BufferAttribute(new Float32Array(position.count).fill(part), 1));
  g.deleteAttribute('uv');
  return g;
}
const box = (w, h, d, x, y, z) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);

const torso = () => {
  const g = new THREE.CylinderGeometry(0.2, 0.16, 0.52, 7, 1).scale(1, 1, 0.62).translate(0, 0.7, 0);
  return piece(g, 0);
};
const detailed = () => mergeGeometries([
  torso(), piece(new THREE.IcosahedronGeometry(0.115, 1).scale(0.9, 1.12, 1).translate(0, 1.13, 0.01).toNonIndexed(), 1),
  piece(new THREE.SphereGeometry(0.125, 7, 4, 0, Math.PI * 2, 0, 1.45).scale(0.93, 1.05, 1.02).rotateX(-0.35).translate(0, 1.15, -0.008), 2),
  piece(box(0.34, 0.14, 0.44, 0, 0.48, 0.18), 2),
  ...[-1, 1].flatMap((s) => {
    const lift = (x, y, z) => [x + s * (0.95 - y) * 0.12, 0.93 + (0.93 - y) * 1.02, z * 0.4 - 0.02];
    return [piece(box(0.085, 0.42, 0.1, s * 0.22, 0.72, 0.05), 0, lift), piece(box(0.07, 0.14, 0.085, s * 0.21, 0.45, 0.13), 1, lift)];
  })
]);
const plain = () => mergeGeometries([piece(new THREE.CylinderGeometry(0.21, 0.17, 0.56, 4, 1, true).rotateY(Math.PI / 4).translate(0, 0.72, 0), 0), piece(new THREE.OctahedronGeometry(0.15).translate(0, 1.14, 0), 1)]);

function crowdMaterial(cheer) {
  const material = new THREE.MeshStandardNodeMaterial({ roughness: 0.9 });
  const shirt = attribute('shirt', 'vec3'), skin = attribute('skin', 'vec4'), part = attribute('part', 'float'), phase = skin.w;
  // Most of them jump up when the crowd cheers, a few always do
  const keen = step(phase.fract(), cheer.mul(0.9).add(0.03)), beat = sin(time.mul(phase.fract().mul(3).add(6)).add(phase.mul(40))).mul(0.5).add(0.5);
  const up = keen.mul(cheer.mul(0.75).add(0.25)), sway = sin(time.mul(1.3).add(phase.mul(17))).mul(0.025);
  material.positionNode = mix(positionLocal, attribute('raised', 'vec3'), up.mul(beat.mul(0.35).add(0.65))).add(vec3(sway.mul(positionLocal.y), up.mul(beat.mul(0.3).add(0.1)), 0));
  const cloth = varying(shirt), face = varying(skin.xyz), of = varying(part);
  material.colorNode = mix(mix(cloth, face, step(0.5, of)), face.mul(0.16).add(vec3(0.02, 0.018, 0.016)), step(1.5, of)).mul(float(0.92));
  return material;
}

// The people in the stands
class StadiumCrowd {
  constructor() {
    this.group = new THREE.Group();
    this.cheer = uniform(0);
    this.level = 0;
    this.sections = [];
    const material = crowdMaterial(this.cheer), near = detailed(), far = plain(), roll = mulberry32(4711), pose = new THREE.Object3D(), color = new THREE.Color();
    for (const side of around(1, 2)) {
      const whole = side.at(-1).s, seats = Array.from({ length: SECTIONS }, () => []);
      for (const { out, y } of seatRows) {
        let last = null, walked = 0, next = 0.5;
        for (const p of side) {
          const x = p.x + p.nx * out, z = p.z + p.nz * out;
          if (last) walked += Math.hypot(x - last[0], z - last[1]);
          last = [x, z];
          if (walked < next) continue;
          next = walked + PITCH - (walked - next) % PITCH;
          const f = p.s / AISLE;
          if (Math.abs(f - Math.floor(f) - 0.5) * AISLE < 1 || p.s < 1 || p.s > whole - 1 || roll() > TAKEN) continue;
          seats[Math.min(SECTIONS - 1, Math.floor(p.s / whole * SECTIONS))].push([x, y + 0.02, z, Math.atan2(-p.nx, -p.nz)]);
        }
      }
      for (const list of seats) this.sections.push(this.section(list, near, far, material, roll, pose, color));
    }
  }

  section(list, near, far, material, roll, pose, color) {
    const shirts = new Float32Array(list.length * 3), skins = new Float32Array(list.length * 4), matrices = new THREE.InstancedBufferAttribute(new Float32Array(list.length * 16), 16);
    const pick = (from) => from[Math.floor(roll() * from.length)], sphere = new THREE.Box3();
    list.forEach(([x, y, z, yaw], i) => {
      pose.position.set(x, y, z);
      pose.rotation.y = yaw + (roll() - 0.5) * 0.5;
      pose.scale.setScalar(0.9 + roll() * 0.18);
      pose.updateMatrix();
      pose.matrix.toArray(matrices.array, i * 16);
      sphere.expandByPoint(pose.position);
      color.set(pick(SHIRTS)).multiplyScalar(0.75 + roll() * 0.3).toArray(shirts, i * 3);
      color.set(pick(SKINS)).toArray(skins, i * 4);
      skins[i * 4 + 3] = roll();
    });
    const around = sphere.getBoundingSphere(new THREE.Sphere()), shirt = new THREE.InstancedBufferAttribute(shirts, 3), skin = new THREE.InstancedBufferAttribute(skins, 4);
    around.radius += 1.5;
    const [close, distant] = [near, far].map((source) => {
      const g = new THREE.BufferGeometry();
      for (const [name, data] of Object.entries(source.attributes)) g.setAttribute(name, data);
      g.setAttribute('shirt', shirt);
      g.setAttribute('skin', skin);
      const mesh = new THREE.InstancedMesh(g, material, list.length);
      mesh.instanceMatrix = matrices;
      mesh.boundingSphere = around;
      mesh.receiveShadow = true;
      this.group.add(mesh);
      return mesh;
    });
    return { close, distant, around };
  }

  get size() { return this.sections.reduce((n, { close }) => n + close.count, 0); }

  // strength 0..1
  applaud(strength) { this.level = Math.max(this.level, strength); }

  update(dt, eye) {
    this.level = Math.max(0, this.level - dt * 0.22);
    this.cheer.value += (this.level - this.cheer.value) * (1 - Math.exp(-dt * 6));
    for (const { close, distant, around } of this.sections) {
      const away = around.center.distanceTo(eye) - around.radius;
      close.visible = away < NEAR;
      distant.visible = away >= NEAR && away < FAR;
    }
  }
}

export { StadiumCrowd };
