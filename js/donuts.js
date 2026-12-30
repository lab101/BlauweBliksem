import * as THREE from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const MAX_DONUTS = 160;
const FAN = 0.085; // rad between donuts fired together
const INTERVAL = 0.14;
const RADIUS = 0.42;
const LIFETIME = 5;
const GRAVITY = 9;
const SPRINKLES = [0xffffff, 0x4fc3f7, 0xffeb3b, 0x81c784, 0xff7043];
const CRUMBS = [0xc98a4b, 0xe0aa6a, 0xff7eb6, 0xff9cc8];

function paint(geometry, hex) {
  const shade = new THREE.Color(hex);
  const values = new Float32Array(geometry.attributes.position.count * 3);
  for (let i = 0; i < values.length; i += 3) shade.toArray(values, i);
  geometry.setAttribute('color', new THREE.BufferAttribute(values, 3));
  return geometry;
}

// A ring lying flat (axis up): dough, pink glaze on top and sprinkles
function donutGeometry() {
  const ring = RADIUS * 0.62, tube = RADIUS * 0.38;
  const parts = [
    paint(new THREE.TorusGeometry(ring, tube, 12, 28).rotateX(Math.PI / 2), 0xc98a4b),
    paint(new THREE.TorusGeometry(ring, tube * 1.04, 10, 28).rotateX(Math.PI / 2).scale(1, 0.85, 1).translate(0, tube * 0.24, 0), 0xff6fae)
  ];
  for (let i = 0; i < 26; i++) {
    const angle = i * 2.4, across = Math.sin(i * 5.3) * 0.75;
    const reach = ring + tube * across;
    parts.push(paint(new THREE.BoxGeometry(0.018, 0.018, 0.07).rotateY(i * 1.7)
      .translate(Math.cos(angle) * reach, tube * (0.24 + 0.88 * Math.sqrt(1 - across * across)), Math.sin(angle) * reach), SPRINKLES[i % SPRINKLES.length]));
  }
  return mergeGeometries(parts);
}

// Donuts fired from the front of the player. They bounce, break street objects, blow up vehicles and burst.
function createDonuts({ scene, particles, breakables, world, explosions, battle }) {
  const mesh = new THREE.InstancedMesh(donutGeometry(), new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.45 }), MAX_DONUTS);
  mesh.instanceMatrix.array.fill(0);
  mesh.count = 1;
  mesh.castShadow = true;
  mesh.frustumCulled = false;
  scene.add(mesh);

  const donuts = [];
  const contact = { nx: 0, nz: 0, depth: 0 };
  const pose = new THREE.Object3D();
  let cooldown = 0;
  let warmup = 3;

  function fire(player, aside) {
    const heading = player.heading + aside * (player.type === 'helicopter' ? FAN * 3 : FAN);
    const sin = Math.sin(heading), cos = Math.cos(heading);
    const car = player.type === 'car';
    const ahead = car ? player.front + 0.5 : 1.4;
    const speed = 34 + Math.max(0, player.speed || 0);
    if (donuts.length >= MAX_DONUTS) donuts.shift();
    // Out of a helicopter they come down a bit ahead
    if (player.type === 'helicopter') {
      const out = 10 + Math.max(0, player.speed) + (player.speed < 0 ? player.speed : 0);
      donuts.push({
        x: player.position.x + sin * 1.6, y: player.position.y - 0.5, z: player.position.z + cos * 1.6,
        vx: sin * out, vy: -24, vz: cos * out, angle: 0, tilt: 0.25, age: 0, bounces: 0
      });
      return;
    }
    donuts.push({
      x: player.position.x + sin * ahead, y: player.position.y + (car ? 0.95 : 1.2), z: player.position.z + cos * ahead,
      vx: sin * speed + (player.vx || 0), vy: 2.2, vz: cos * speed + (player.vz || 0),
      angle: 0, tilt: 0.25, age: 0, bounces: 0
    });
  }

  function burst(d) {
    const ground = world.ground(d.x, d.z, d.y);
    const at = { x: d.x, y: Math.max(d.y, ground + 0.15), z: d.z, ground, vx: d.vx * 0.12, vz: d.vz * 0.12, burst: 5, up: 5 };
    particles.chunks(26, { ...at, size: [0.06, 0.15], colors: CRUMBS });
    particles.chunks(30, { ...at, burst: 7, size: [0.025, 0.045], shape: [1, 1, 3], colors: SPRINKLES });
    particles.dust(3, { x: at.x, y: at.y, z: at.z, size: [0.5, 1], color: 0xffd9ea, alpha: 0.5, life: [0.3, 0.6] });
  }

  // Advances a donut; returns true once it has burst
  function move(d, dt) {
    d.age += dt;
    d.angle += dt * 14;
    d.vy -= GRAVITY * dt;
    d.x += d.vx * dt;
    d.y += d.vy * dt;
    d.z += d.vz * dt;
    if (breakables.hitWithBall(d.x, d.y, d.z, RADIUS, d.vx, d.vz)) return true;
    if (explosions.hitWithBall(d.x, d.y, d.z, RADIUS, d.vx, d.vz)) return true;
    if (battle.hitWithBall(d.x, d.y, d.z, RADIUS)) return true;
    for (const c of world.colliders(d.x, d.z, 3)) {
      if (!world.contact(c, d.x, d.y, d.z, RADIUS, contact)) continue;
      const into = d.vx * contact.nx + d.vz * contact.nz;
      if (into >= 0) continue;
      if (d.bounces++ > 1) return true;
      d.x += contact.nx * contact.depth;
      d.z += contact.nz * contact.depth;
      d.vx -= contact.nx * into * 1.6;
      d.vz -= contact.nz * into * 1.6;
    }
    const floor = world.ground(d.x, d.z, d.y) + 0.16;
    if (d.y < floor) {
      d.y = floor;
      d.vy = Math.abs(d.vy) * 0.55;
      d.vx *= 0.92;
      d.vz *= 0.92;
    }
    return d.age > LIFETIME;
  }

  // Fires `times` donuts at once; returns whether it did
  function update(dt, player, firing, times = 1) {
    cooldown = Math.max(0, cooldown - dt);
    const fires = firing && !cooldown;
    if (fires) {
      for (let i = 0; i < times; i++) fire(player, (times - 1) / 2 - i);
      cooldown = INTERVAL;
    }
    if (donuts.length) explosions.gather(player.position.x, player.position.z);
    for (let i = donuts.length - 1; i >= 0; i--) {
      const d = donuts[i];
      const steps = Math.ceil(Math.hypot(d.vx, d.vy, d.vz) * dt / 0.5) || 1; // half a metre at most, so nothing is skipped
      for (let s = 0; s < steps; s++) {
        if (!move(d, dt / steps)) continue;
        burst(d);
        donuts.splice(i, 1);
        break;
      }
    }
    donuts.forEach((d, i) => {
      pose.position.set(d.x, d.y, d.z);
      pose.rotation.set(d.tilt, d.angle, 0);
      pose.updateMatrix();
      mesh.setMatrixAt(i, pose.matrix);
    });
    if (warmup > 0) warmup--;
    mesh.visible = donuts.length > 0 || warmup > 0;
    if (donuts.length) {
      mesh.count = donuts.length;
      mesh.instanceMatrix.needsUpdate = true;
    }
    return fires;
  }

  return { update, donuts };
}

export { createDonuts };
