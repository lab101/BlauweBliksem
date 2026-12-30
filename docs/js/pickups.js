import * as THREE from 'three/webgpu';
import { color, uv } from 'three/tsl';
import { transparentEffectMRT } from './tsl-materials.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { boostIcon } from './boost-icons.js';
import { doubleDonutGeometry } from './double-donut-model.js';
import { helicopterItem } from './helicopter-item.js';
import { candyGeometry } from './candy-model.js';
import { iceCreamItem } from './ice-cream-item.js';
import { switchArrows } from './car-switch-item.js';

const VIEW = 240;
const CAPACITY = 64;
const RETURN_TIME = 40, RARE_TIME = 150;
const MIN_ROAD = 45;
const HEIGHT = 1.15, HALO = 3.4;
const KINDS = {
  donuts: { hex: 0xffb81c, glow: 0.45, metalness: 0.85, roughness: 0.25, sparks: [0xffc83d, 0xffe9a8, 0xff9d00] },
  nitro: { hex: 0x25a8ff, glow: 1.1, sparks: [0x25a8ff, 0xaee3ff, 0xffffff] },
  x2: { hex: 0x3ddc84, glow: 1.1, sparks: [0x3ddc84, 0xc6ffdf, 0xffffff] },
  x3: { hex: 0xff8a1f, glow: 1.2, sparks: [0xff8a1f, 0xffd9a8, 0xffffff] },
  x4: { hex: 0xff3d9a, glow: 1.2, sparks: [0xff3d9a, 0xffc2e0, 0xffffff] },
  double: { hex: 0xff5fae, tint: 0xffffff, glow: 0.12, painted: true, sparks: [0xff5fae, 0xffc1e0, 0xffffff, 0xc98a4b] },
  helicopter: { hex: 0x2f86ff, tint: 0xffffff, glow: 0.22, painted: true, sparks: [0x25a8ff, 0xffd21f, 0xffffff] },
  icecream: { hex: 0xff8fc0, tint: 0xffffff, glow: 0.16, painted: true, sparks: [0xff8fc0, 0xfff1d6, 0x7fdcb8, 0xffc93c] },
  switch: { hex: 0x12d8c4, glow: 1, sparks: [0x12d8c4, 0xb6fff6, 0xffffff] },
  candy: { hex: 0xff2f55, glow: 0.35, painted: true, sparks: [0xff3b5c, 0xffc81f, 0x36d67a, 0x3da5ff] }
};
const RARE = [23, 'icecream', 61]; // the first of these places, what lies there, and how many places on the next one is
// What lies on one road after another
const ORDER = ['donuts', 'nitro', 'x2', 'donuts', 'nitro', 'double', 'x3', 'donuts', 'nitro', 'x4', 'donuts', 'candy', 'nitro', 'switch', 'helicopter'];

function goldDonut() {
  const parts = [new THREE.TorusGeometry(0.5, 0.27, 16, 36)];
  for (let i = 0; i < 28; i++) {
    const angle = i * 2.4, lift = Math.sin(i * 5.3) * 0.7;
    const reach = 0.5 + 0.27 * lift, out = 0.27 * Math.sqrt(1 - lift * lift);
    for (const side of [-1, 1]) {
      parts.push(new THREE.BoxGeometry(0.035, 0.12, 0.035).rotateZ(i * 1.7).translate(Math.cos(angle) * reach, Math.sin(angle) * reach, side * out));
    }
  }
  return mergeGeometries(parts);
}

function bolt() {
  const shape = new THREE.Shape([[0.14, 0.85], [-0.46, -0.08], [-0.06, -0.08], [-0.16, -0.85], [0.46, 0.14], [0.06, 0.14]].map(([x, y]) => new THREE.Vector2(x, y)));
  return new THREE.ExtrudeGeometry(shape, { depth: 0.16, bevelThickness: 0.05, bevelSize: 0.05, bevelSegments: 2 }).translate(0, 0, -0.08);
}

function spotsOn(edges) {
  const spots = [];
  edges.forEach((e, i) => {
    if (e.len < MIN_ROAD || i % 2) return;
    const hash = (i * 0.618034) % 1;
    const lane = e.lanes[Math.floor(hash * 97) % e.lanes.length];
    const s = e.len * (0.25 + hash * 0.5);
    const n = spots.length, kind = n % RARE[2] === RARE[0] ? RARE[1] : ORDER[(i >> 1) % ORDER.length];
    spots.push({ kind, x: e.sx + e.dx * s + e.rx * lane, z: e.sz + e.dz * s + e.rz * lane, away: 0, size: 1, phase: hash * 6 });
  });
  return spots;
}

// A soft glow around each of them, that faces the camera
function haloMesh() {
  const material = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending });
  material.colorNode = color(0xffffff);
  material.opacityNode = uv().sub(0.5).length().mul(2).oneMinus().max(0).pow(2).mul(0.55);
  material.mrtNode = transparentEffectMRT;
  const mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(HALO, HALO), material, CAPACITY * 2);
  mesh.instanceMatrix.array.fill(0);
  for (let i = 0; i < CAPACITY * 2; i++) mesh.setColorAt(i, new THREE.Color(0xffffff));
  mesh.count = 1;
  mesh.frustumCulled = false;
  mesh.renderOrder = 3;
  return mesh;
}

// Rotating gold donuts, nitro bolts and donut multipliers on the street. onCollect(kind) runs when the player touches one.
// showcase: the vehicles in the nearest place to switch.
function createPickups({ scene, edges, groundAt, particles, showcase, onCollect }) {
  const spots = spotsOn(edges);
  const shapes = { donuts: goldDonut, nitro: bolt, x2: () => boostIcon(2), x3: () => boostIcon(3), x4: () => boostIcon(4), double: doubleDonutGeometry, helicopter: helicopterItem, icecream: iceCreamItem, switch: switchArrows, candy: () => candyGeometry(0.52, 2).rotateZ(0.4) };
  const meshes = {}, used = {};
  for (const [kind, { hex, tint = hex, glow, painted = false, metalness = 0.2, roughness = 0.3 }] of Object.entries(KINDS)) {
    const material = new THREE.MeshStandardNodeMaterial({ color: tint, metalness, roughness, vertexColors: painted, side: painted ? THREE.DoubleSide : THREE.FrontSide });
    material.emissiveNode = color(hex).mul(glow);
    meshes[kind] = new THREE.InstancedMesh(shapes[kind](), material, CAPACITY);
  }
  for (const mesh of Object.values(meshes)) {
    mesh.instanceMatrix.array.fill(0);
    mesh.count = 1;
    mesh.castShadow = true;
    mesh.frustumCulled = false;
    scene.add(mesh);
  }
  const halo = haloMesh(), glow = new THREE.Object3D(), tint = new THREE.Color(), ahead = new THREE.Vector3();
  let glowing = 0;
  scene.add(halo);
  const pose = new THREE.Object3D();
  let near = [];
  let gatheredX = Infinity, gatheredZ = Infinity;
  let warmup = 3;

  function collect(spot, y) {
    spot.away = spot.kind === RARE[1] ? RARE_TIME : RETURN_TIME;
    spot.size = 0;
    const colors = KINDS[spot.kind].sparks;
    particles.sparks(70, { x: spot.x, y: y + HEIGHT, z: spot.z, ground: y, burst: 7, up: 7, size: [0.025, 0.05], colors });
    onCollect(spot.kind);
  }

  function update(dt, elapsed, player, camera) {
    const { x, y, z } = player.position;
    if (Math.hypot(x - gatheredX, z - gatheredZ) > 30) {
      gatheredX = x;
      gatheredZ = z;
      near = spots.filter((s) => Math.abs(s.x - x) < VIEW + 30 && Math.abs(s.z - z) < VIEW + 30);
    }
    for (const spot of spots) if (spot.away > 0) spot.away -= dt;
    for (const kind in KINDS) used[kind] = 0;
    glowing = 0;
    glow.quaternion.copy(camera.quaternion);
    ahead.set(0, 0, -1).applyQuaternion(camera.quaternion);
    let nearest = null, nearestDistance = VIEW;
    const reach = player.type === 'car' ? player.halfLength + 0.3 : 1.4;
    for (const spot of near) {
      if (spot.away > 0) continue;
      const distance = Math.hypot(spot.x - x, spot.z - z);
      if (distance > VIEW || used[spot.kind] >= CAPACITY) continue;
      const ground = groundAt(spot.x, spot.z);
      if (distance < reach && Math.abs(y - ground) < 2) {
        collect(spot, ground);
        continue;
      }
      spot.size = Math.min(1, spot.size + dt * 3);
      // Grows in at the edge of view and when it returns
      pose.scale.setScalar(Math.max(0.01, Math.min(spot.size, (VIEW - distance) / 40)));
      pose.position.set(spot.x, ground + HEIGHT + Math.sin(elapsed * 2 + spot.phase) * 0.12, spot.z);
      pose.rotation.y = elapsed * 2.4 + spot.phase;
      pose.updateMatrix();
      if (glowing < CAPACITY * 2) {
        glow.position.copy(pose.position).addScaledVector(ahead, 0.9); // behind it, so that its shape stays clear
        glow.scale.copy(pose.scale);
        glow.updateMatrix();
        halo.setMatrixAt(glowing, glow.matrix);
        halo.setColorAt(glowing++, tint.set(KINDS[spot.kind].hex));
      }
      if (spot.kind === 'switch' && distance < nearestDistance) {
        nearest = spot;
        nearestDistance = distance;
      }
      meshes[spot.kind].setMatrixAt(used[spot.kind]++, pose.matrix);
    }
    if (nearest) showcase.show(nearest.x, groundAt(nearest.x, nearest.z) + HEIGHT, nearest.z, elapsed * 0.9, Math.min(nearest.size, (VIEW - nearestDistance) / 40), elapsed);
    else showcase.hide();
    if (warmup > 0) warmup--;
    halo.visible = glowing > 0 || warmup > 0;
    if (glowing) {
      halo.count = glowing;
      halo.instanceMatrix.needsUpdate = halo.instanceColor.needsUpdate = true;
    }
    for (const kind in KINDS) {
      const mesh = meshes[kind];
      mesh.visible = used[kind] > 0 || warmup > 0;
      if (!used[kind]) continue;
      mesh.count = used[kind];
      mesh.instanceMatrix.needsUpdate = true;
    }
  }

  function reset() {
    for (const spot of spots) spot.away = 0;
  }

  return { update, reset, spots };
}

export { createPickups, spotsOn };
