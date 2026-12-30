import * as THREE from 'three/webgpu';
import { candyGeometry } from './candy-model.js';

const CAPACITY = 48;
const INTERVAL = 0.09;
const CAR_INTERVAL = 0.25; // s between cars it aims at, so they don't all go up in the same frame
const RANGE = 95;
const SPEED = 62;
const RADIUS = 0.3;
const LIFETIME = 2.4;
const POWER = 0.5; // of a donut, against the creatures
const COLORS = [0xff3b5c, 0xffc81f, 0x36d67a, 0x3da5ff, 0xb45cff, 0xff8a2a];

// The best next target from (x, z): the nearest one nobody aims at yet that isn't behind a building
function pickTarget(targets, taken, x, z, isClear) {
  return targets
    .map((t) => ({ t, distance: Math.hypot(t.x - x, t.z - z) }))
    .filter(({ t, distance }) => distance < RANGE && !taken.has(t.source))
    .sort((a, b) => a.distance - b.distance)
    .slice(0, 6)
    .find(({ t }) => isClear(t))?.t ?? null;
}

// Rapid fire that finds its own targets: every car that still drives and the creatures
function createCandyCannon({ scene, particles, breakables, world, explosions, battle }) {
  const mesh = new THREE.InstancedMesh(candyGeometry(RADIUS), new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.3, side: THREE.DoubleSide }), CAPACITY);
  mesh.instanceMatrix.array.fill(0);
  mesh.setColorAt(0, new THREE.Color(1, 1, 1));
  mesh.count = 1;
  mesh.castShadow = true;
  mesh.frustumCulled = false;
  scene.add(mesh);

  const candies = [];
  const taken = new Set();
  const contact = { nx: 0, nz: 0, depth: 0 };
  const pose = new THREE.Object3D(), hue = new THREE.Color();
  let cooldown = 0, carCooldown = 0, shots = 0, warmup = 3;

  const blocked = (x, y, z, r) => world.colliders(x, z, 2).some((c) => world.contact(c, x, y, z, r, contact));

  function clearLine(x, y, z, t) {
    const steps = Math.ceil(Math.hypot(t.x - x, t.z - z) / 3);
    for (let i = 1; i < steps; i++) {
      const k = i / steps;
      if (blocked(x + (t.x - x) * k, y + (t.aimY - y) * k, z + (t.z - z) * k, 0.1)) return false;
    }
    return true;
  }

  function fire(player) {
    const sin = Math.sin(player.heading), cos = Math.cos(player.heading);
    const x = player.position.x, z = player.position.z, y = player.position.y + (player.type === 'car' ? 1.9 : 2.1);
    const clear = (t) => clearLine(x, y, z, t);
    let target = null;
    if (carCooldown <= 0) {
      const cars = explosions.near.map((c) => ({ source: c.source, x: c.x, z: c.z, aimY: c.y + 0.7 }));
      target = pickTarget(cars, taken, x, z, clear);
      if (target) {
        taken.add(target.source);
        carCooldown = CAR_INTERVAL;
      }
    }
    const creatures = battle.targets();
    target ??= creatures.length ? pickTarget([...creatures.slice(shots % creatures.length), ...creatures.slice(0, shots % creatures.length)], taken, x, z, clear) : null;
    const aside = (Math.random() - 0.5) * 0.3;
    const d = { dx: Math.sin(player.heading + aside), dy: 0.03, dz: Math.cos(player.heading + aside) };
    candies.push({ x: x + sin * 0.6, y, z: z + cos * 0.6, ...d, source: target?.source ?? null, age: 0, spin: Math.random() * 6, color: COLORS[shots++ % COLORS.length] });
  }

  // Where the target of a candy is now, or null when it is gone
  function whereIs(source) {
    const car = explosions.near.find((c) => c.source === source);
    if (car) return { x: car.x, y: car.y + 0.7, z: car.z };
    const creature = battle.targets().find((c) => c.source === source);
    return creature ? { x: creature.x, y: creature.aimY, z: creature.z } : null;
  }

  function aim(c) {
    const to = c.source && whereIs(c.source);
    if (!to) return;
    const dx = to.x - c.x, dy = to.y - c.y, dz = to.z - c.z, far = Math.hypot(dx, dy, dz) || 1;
    [c.dx, c.dy, c.dz] = [dx / far, dy / far, dz / far];
  }

  function burst(c) {
    const ground = world.ground(c.x, c.z, c.y);
    const at = { x: c.x, y: Math.max(c.y, ground + 0.15), z: c.z, ground };
    particles.chunks(9, { ...at, burst: 6, up: 5, size: [0.05, 0.13], colors: [c.color, 0xffffff] });
    particles.leaves(2, { ...at, burst: 2, up: 2, size: [0.12, 0.2], life: [1, 2], colors: [c.color] });
  }

  // Returns true once it hits something
  function move(c, dt) {
    c.x += c.dx * SPEED * dt;
    c.y += c.dy * SPEED * dt;
    c.z += c.dz * SPEED * dt;
    const vx = c.dx * SPEED, vz = c.dz * SPEED;
    return explosions.hitWithBall(c.x, c.y, c.z, RADIUS, vx, vz) || battle.hitWithBall(c.x, c.y, c.z, RADIUS, POWER)
      || breakables.hitWithBall(c.x, c.y, c.z, RADIUS, vx, vz) || c.y < world.ground(c.x, c.z, c.y) + 0.1 || blocked(c.x, c.y, c.z, RADIUS);
  }

  function update(dt, player, firing) {
    cooldown -= dt;
    carCooldown -= dt;
    if (firing || candies.length) explosions.gather(player.position.x, player.position.z);
    if (firing && cooldown <= 0 && candies.length < CAPACITY) {
      fire(player);
      cooldown = INTERVAL;
    }
    for (let i = candies.length - 1; i >= 0; i--) {
      const c = candies[i];
      c.age += dt;
      aim(c);
      const steps = Math.ceil(SPEED * dt / 0.6) || 1;
      let done = c.age > LIFETIME;
      for (let s = 0; s < steps && !done; s++) done = move(c, dt / steps);
      if (!done) continue;
      burst(c);
      taken.delete(c.source);
      candies.splice(i, 1);
    }
    candies.forEach((c, i) => {
      pose.position.set(c.x, c.y, c.z);
      pose.rotation.set(c.spin + c.age * 9, c.spin + c.age * 14, 0);
      pose.updateMatrix();
      mesh.setMatrixAt(i, pose.matrix);
      mesh.setColorAt(i, hue.set(c.color));
    });
    if (warmup > 0) warmup--;
    mesh.visible = candies.length > 0 || warmup > 0;
    if (candies.length) {
      mesh.count = candies.length;
      mesh.instanceMatrix.needsUpdate = mesh.instanceColor.needsUpdate = true;
    }
  }

  function clear() {
    candies.length = 0;
    taken.clear();
  }

  return { update, clear, candies };
}

export { createCandyCannon, pickTarget };
