import * as THREE from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { ImprovedNoise } from 'three/addons/math/ImprovedNoise.js';
import { attribute, mix, vertexColor } from 'three/tsl';
import { fluff, tint } from './creature-fluff.js';

const CAPACITY = 24;
const LIFETIME = 11;
const TURN = 0.85; // rad/s: how sharply it follows the player
const LOCK = 15; // m: closer than this it flies straight on, so it can be dodged
const STEP = 0.5;
const WOBBLE = 0.45; // how far the noise pushes it off its line
const CALM = 45; // m: from here on one that is aimed at the player wobbles less and less
const SIZES = { person: [0.4, 0.4, 1.9], cyclist: [0.4, 0.95, 1.9] };

// A fluffy rocket along +z: white fur takes the instance's colour, the nose and fins are its second colour
function missileGeometry() {
  const parts = [
    ...fluff([0, 0, 0], [0.62, 0.62, 1], { density: 34, length: 0.3, color: () => 0xffffff }),
    ...[0, 1, 2].flatMap((i) => {
      const angle = i * Math.PI * 2 / 3 + Math.PI / 2;
      return fluff([Math.cos(angle) * 0.75, Math.sin(angle) * 0.75, -0.8], [0.26, 0.26, 0.42], { density: 60, length: 0.2, color: () => 0xffffff });
    })
  ].map((g) => mark(g, 0));
  parts.push(...fluff([0, 0, 0.92], [0.4, 0.4, 0.4], { density: 50, length: 0.18, color: () => 0xffffff }).map((g) => mark(g, 1)));
  parts.push(mark(tint(new THREE.SphereGeometry(0.2, 12, 8).translate(0, 0, 1.38), 0xffffff), 1));
  return mergeGeometries(parts);
}

function mark(geometry, tip) {
  geometry.setAttribute('isTip', new THREE.BufferAttribute(new Float32Array(geometry.attributes.position.count).fill(tip), 1));
  return geometry;
}

// The distance from a missile to the player's body, a box along its heading
function gapToPlayer(player, x, y, z) {
  const [halfW, halfL, tall] = SIZES[player.type] || [player.halfWidth ?? 0.9, player.halfLength ?? 2.2, player.kind === 'bus' ? 3 : player.kind === 'icecream' ? 2.7 : player.kind === 'monster' ? 2.8 : 1.5];
  const dx = x - player.position.x, dz = z - player.position.z;
  const sin = Math.sin(player.heading), cos = Math.cos(player.heading);
  const across = Math.max(0, Math.abs(dx * cos - dz * sin) - halfW), along = Math.max(0, Math.abs(dx * sin + dz * cos) - halfL);
  const up = Math.max(0, player.position.y - y, y - player.position.y - tall);
  return Math.hypot(across, along, up);
}

// Turns a missile's direction towards the player, at most `turn` radians
function steer(m, dx, dy, dz, turn) {
  const far = Math.hypot(dx, dy, dz) || 1;
  const dot = Math.max(-1, Math.min(1, (m.dx * dx + m.dy * dy + m.dz * dz) / far));
  const angle = Math.acos(dot);
  if (angle < 1e-4) return;
  const t = Math.min(1, turn / angle);
  m.dx += (dx / far - m.dx) * t;
  m.dy += (dy / far - m.dy) * t;
  m.dz += (dz / far - m.dz) * t;
  const size = Math.hypot(m.dx, m.dy, m.dz) || 1;
  m.dx /= size;
  m.dy /= size;
  m.dz /= size;
}

// Slow fluffy missiles that home in on the player and burst on whatever they hit
function createFluffMissiles({ scene, particles, world, onHit, onLaunch }) {
  const geometry = missileGeometry();
  const bodies = new THREE.InstancedBufferAttribute(new Float32Array(CAPACITY * 3), 3);
  const tips = new THREE.InstancedBufferAttribute(new Float32Array(CAPACITY * 3), 3);
  geometry.setAttribute('bodyTint', bodies);
  geometry.setAttribute('tipTint', tips);
  const material = new THREE.MeshStandardNodeMaterial({ roughness: 0.95, side: THREE.DoubleSide });
  const hue = mix(attribute('bodyTint', 'vec3'), attribute('tipTint', 'vec3'), attribute('isTip', 'float')).mul(vertexColor().xyz);
  material.colorNode = hue;
  material.emissiveNode = hue.mul(0.45);
  const mesh = new THREE.InstancedMesh(geometry, material, CAPACITY);
  mesh.instanceMatrix.array.fill(0);
  mesh.count = 1;
  mesh.castShadow = true;
  mesh.frustumCulled = false;
  scene.add(mesh);

  const missiles = [];
  const perlin = new ImprovedNoise();
  const contact = { nx: 0, nz: 0, depth: 0 };
  const pose = new THREE.Object3D(), ahead = new THREE.Vector3(), hex = new THREE.Color();
  let warmup = 3;

  // astray: how far off the player it is sent (rad), 0 to follow them
  function launch(kind, x, y, z, player, astray = 0) {
    if (missiles.length >= CAPACITY) return;
    const m = { ...kind.missile, x, y, z, age: 0, due: 0, spin: Math.random() * 6, seed: Math.random() * 200, aimed: astray === 0, passed: astray !== 0, fluff: kind.fluff };
    const px = player.position.x - x, pz = player.position.z - z, sin = Math.sin(astray), cos = Math.cos(astray);
    const dx = px * cos + pz * sin, dy = player.position.y + 0.8 - y, dz = pz * cos - px * sin;
    const far = Math.hypot(dx, dy, dz) || 1;
    // Lobbed: it starts out flatter than the straight line
    Object.assign(m, { dx: dx / far, dy: dy / far + 0.25, dz: dz / far });
    steer(m, m.dx, m.dy, m.dz, 0);
    missiles.push(m);
    particles.chunks(18, { x, y, z, ground: y - 20, burst: 4, size: [0.1, 0.3], shape: [1, 0.4, 1], life: [0.8, 1.6], colors: m.fluff });
    onLaunch(x, y, z);
  }

  function burst(m) {
    const ground = world.ground(m.x, m.z, m.y);
    const at = { x: m.x, y: Math.max(m.y, ground + 0.3), z: m.z };
    particles.chunks(70, { ...at, ground, spread: 0.5, burst: 7, up: 6, size: [0.08, 0.34], shape: [1, 0.4, 1], life: [1.5, 3.5], colors: m.fluff });
    particles.dust(8, { ...at, spread: 0.6, burst: 2.5, size: [0.8, 1.8], alpha: 0.45, life: [0.4, 1], color: m.fluff[1] });
  }

  // Moves a missile; returns 'player' or 'wall' when it hits something
  function move(m, dt, player) {
    const dx = player.position.x - m.x, dy = player.position.y + 0.7 - m.y, dz = player.position.z - m.z;
    const gap = Math.hypot(dx, dy, dz), wobble = WOBBLE * (m.aimed ? Math.min(1, gap / CALM) : 1);
    if (gap < LOCK) m.passed = true;
    if (!m.passed) steer(m, dx, dy, dz, TURN * dt);
    const side = perlin.noise(m.age * 0.8, m.seed, 0) * 2 * wobble, lift = perlin.noise(m.age * 0.9, 0, m.seed) * wobble;
    m.vx = m.dx + m.dz * side;
    m.vy = m.dy + lift;
    m.vz = m.dz - m.dx * side;
    m.x += m.vx * m.speed * dt;
    m.y += m.vy * m.speed * dt;
    m.z += m.vz * m.speed * dt;
    if (gapToPlayer(player, m.x, m.y, m.z) < m.size * 0.75) return 'player';
    if (m.y < world.ground(m.x, m.z, m.y) + 0.35) return 'wall';
    for (const c of world.colliders(m.x, m.z, 2)) if (world.contact(c, m.x, m.y, m.z, m.size * 0.5, contact)) return 'wall';
    return null;
  }

  // A donut of radius r at (x, y, z) shoots a missile down
  function hitWithBall(x, y, z, r) {
    const at = missiles.findIndex((m) => Math.hypot(m.x - x, m.y - y, m.z - z) < m.size + r);
    if (at < 0) return false;
    burst(missiles[at]);
    missiles.splice(at, 1);
    return true;
  }

  function clear() {
    for (const m of missiles) burst(m);
    missiles.length = 0;
  }

  function update(dt, player) {
    for (let i = missiles.length - 1; i >= 0; i--) {
      const m = missiles[i];
      m.age += dt;
      const steps = Math.ceil(m.speed * dt / STEP);
      let hit = m.age > LIFETIME ? 'wall' : null;
      for (let s = 0; s < steps && !hit; s++) hit = move(m, dt / steps, player);
      m.due += dt * 16;
      for (; m.due >= 1; m.due--) {
        particles.dust(1, { x: m.x - m.dx * m.size, y: m.y - m.dy * m.size, z: m.z - m.dz * m.size, spread: 0.2, burst: 0.3, size: [0.35 * m.size, 0.7 * m.size], grow: 1.8, alpha: 0.4, life: [0.5, 1.1], color: m.fluff[1] });
      }
      if (!hit) continue;
      burst(m);
      missiles.splice(i, 1);
      if (hit === 'player') onHit(m);
    }
    missiles.forEach((m, i) => {
      pose.position.set(m.x, m.y, m.z);
      pose.lookAt(ahead.set(m.x + m.vx, m.y + m.vy, m.z + m.vz));
      pose.rotateZ(m.spin + m.age * 2.5);
      pose.scale.setScalar(m.size * Math.min(1, 0.3 + m.age * 2.5));
      pose.updateMatrix();
      mesh.setMatrixAt(i, pose.matrix);
      hex.set(m.color).toArray(bodies.array, i * 3);
      hex.set(m.tip).toArray(tips.array, i * 3);
    });
    if (warmup > 0) warmup--;
    mesh.visible = missiles.length > 0 || warmup > 0;
    if (missiles.length) {
      mesh.count = missiles.length;
      mesh.instanceMatrix.needsUpdate = bodies.needsUpdate = tips.needsUpdate = true;
    }
  }

  return { launch, update, hitWithBall, clear, missiles };
}

export { createFluffMissiles, gapToPlayer, steer };
