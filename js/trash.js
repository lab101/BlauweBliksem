import * as THREE from 'three/webgpu';
import { readSurface } from './car-surface.js';
import { TRASH, trashMaterial } from './trash-shapes.js';

// The rubbish of a bin that is hit: it flies about and stays on the street for a while. Light, limp things may land on
// the car, stick to it for a few seconds and blow off again.
const LOOSE = 40, HELD = 5; // of one kind at once
const SCATTER = ['banana', 'banana', 'cup', 'cup', 'can', 'can', 'bottle', 'pizza', 'paper', 'paper', 'paper', 'news', 'bag', 'sock'];
const CLINGS = ['banana', 'rag', 'shirt', 'rope', 'news', 'sock', 'banana'];
const LIMP = { rag: 2.6, shirt: 2.6, news: 3, sock: 1.8, paper: 1.6, rope: 1.1, banana: 0.8 }; // how much the air slows it
const STAYS = [14, 26], CLUNG = [3, 6.5]; // s on the street, and on the car
const GRAVITY = 14;

const between = ([a, b]) => a + Math.random() * (b - a);
const pick = (list) => list[Math.floor(Math.random() * list.length)];
const up = new THREE.Vector3(0, 1, 0), v = new THREE.Vector3(), turn = new THREE.Quaternion(), pose = new THREE.Object3D();

function createTrash({ scene, groundAt }) {
  const material = trashMaterial(), sets = {}, loose = [], held = [];
  let root = null, look = null, warmup = 4;
  for (const kind of Object.keys(TRASH)) {
    const make = (room) => {
      const mesh = new THREE.InstancedMesh(sets[kind]?.free.geometry ?? TRASH[kind](), material, room);
      mesh.name = 'Trash';
      mesh.instanceMatrix.array.fill(0);
      mesh.frustumCulled = false;
      mesh.castShadow = mesh.receiveShadow = true;
      return mesh;
    };
    sets[kind] = { free: make(LOOSE) };
    scene.add(sets[kind].free);
    if (CLINGS.includes(kind)) sets[kind].held = make(HELD);
  }

  const free = (kind, x, y, z, vx, vy, vz) => {
    if (loose.length > 160) loose.shift();
    loose.push({
      kind, x, y, z, vx, vy, vz, left: between(STAYS), drag: LIMP[kind] ?? 0.25, size: 0.9 + Math.random() * 0.25, sway: Math.random() * 6,
      turn: new THREE.Quaternion().random(), axis: new THREE.Vector3().randomDirection(), spin: (Math.random() - 0.5) * 22, rests: false
    });
  };

  // Rides along with the vehicle that is driven now
  function follow(player) {
    const now = player.leans ? player.model.body : player.chassisPivot ?? player.mesh;
    if (now === root && player.model === look) return;
    root = now;
    look = player.model;
    held.length = 0;
    for (const { held: mesh } of Object.values(sets)) if (mesh) root.add(mesh);
  }

  // Finds a few places on top of the car, the bonnet and the windscreen first
  function cling(player, x, y, z) {
    follow(player);
    const from = root.worldToLocal(new THREE.Vector3(x, y, z)), ahead = Math.sign(player.speed) || 1, many = 2 + Math.floor(Math.random() * 3), start = Math.floor(Math.random() * CLINGS.length);
    for (let i = 0; i < many; i++) {
      const kind = CLINGS[(start + i) % CLINGS.length];
      if (held.filter((one) => one.kind === kind).length >= HELD) continue;
      const px = (Math.random() * 2 - 1) * player.halfWidth * 0.68, pz = ahead * (Math.random() * 0.85 - 0.05) * player.halfLength;
      const hit = readSurface(root, px, pz, 0.1, null)(px, pz);
      if (!hit || hit.normal.y < 0.25) continue;
      held.push({
        kind, from, to: new THREE.Vector3(px, hit.y + 0.012, pz), age: 0, flight: 0.3 + Math.random() * 0.3, life: between(CLUNG), size: 1 + Math.random() * 0.2, phase: Math.random() * 6,
        turn: new THREE.Quaternion().setFromUnitVectors(up, hit.normal).multiply(turn.setFromAxisAngle(up, Math.random() * 6.28))
      });
    }
  }

  // Out of a bin at (x, y, z) that is hit with speed (vx, vz). player: whose car did it
  function spill(x, y, z, vx, vz, player = null) {
    const speed = Math.hypot(vx, vz), force = 0.5 + Math.min(1, speed / 18);
    for (const kind of SCATTER) {
      if (Math.random() > 0.55 + force * 0.4) continue;
      const a = Math.random() * 6.28, burst = 1 + Math.random() * 3.2, share = 0.25 + Math.random() * 0.75;
      free(kind, x + Math.cos(a) * 0.2, y + 0.3 + Math.random() * 0.5, z + Math.sin(a) * 0.2, vx * share + Math.cos(a) * burst, 2.5 + Math.random() * 5.5 * force, vz * share + Math.sin(a) * burst);
    }
    if (player) cling(player, x, y + 0.7, z);
  }

  function fly(one, dt) {
    one.left -= dt;
    if (one.rests) return;
    const slow = Math.exp(-one.drag * dt);
    one.vx *= slow;
    one.vz *= slow;
    one.vy = one.vy * slow - GRAVITY * dt * (one.drag > 1.2 ? 0.5 : 1);
    one.sway += dt * 5;
    if (one.drag > 1.2) { one.vx += Math.sin(one.sway) * dt * 6; one.vz += Math.cos(one.sway * 0.8) * dt * 6; }
    one.x += one.vx * dt;
    one.y += one.vy * dt;
    one.z += one.vz * dt;
    one.turn.premultiply(turn.setFromAxisAngle(one.axis, one.spin * dt));
    const ground = groundAt(one.x, one.z) + 0.004;
    if (one.y > ground) return;
    one.y = ground;
    if (one.vy < -2.4 && one.drag < 1) {
      one.vy *= -0.32;
      one.vx *= 0.6;
      one.vz *= 0.6;
      one.spin *= 0.5;
      return;
    }
    one.vx *= Math.exp(-7 * dt);
    one.vz *= Math.exp(-7 * dt);
    one.vy = 0;
    one.spin = 0;
    // Down on its flat side
    one.flat ??= new THREE.Quaternion().setFromAxisAngle(up, Math.random() * 6.28);
    one.turn.slerp(one.flat, 1 - Math.exp(-10 * dt));
    one.rests = Math.hypot(one.vx, one.vz) < 0.05 && one.turn.angleTo(one.flat) < 0.02;
  }

  const stamp = (mesh, count) => { pose.updateMatrix(); mesh.setMatrixAt(count, pose.matrix); };

  // player: the vehicle that is driven
  function update(dt, player) {
    if (root && player.mesh) follow(player);
    // Rubbish on the street is swept up by a car that passes
    const speed = player.speed || 0, sin = Math.sin(player.heading), cos = Math.cos(player.heading);
    for (let i = loose.length - 1; i >= 0; i--) {
      const one = loose[i];
      fly(one, dt);
      if (one.left <= 0) { loose.splice(i, 1); continue; }
      if (Math.abs(speed) < 3 || one.y - player.position.y > 0.4 || one.y < player.position.y - 0.5) continue;
      const dx = one.x - player.position.x, dz = one.z - player.position.z;
      if (Math.abs(dx * cos - dz * sin) > (player.halfWidth ?? 0.5) || Math.abs(dx * sin + dz * cos) > (player.halfLength ?? 1)) continue;
      one.rests = false;
      one.vx = sin * speed * (0.3 + Math.random() * 0.4) + (Math.random() - 0.5) * 3;
      one.vz = cos * speed * (0.3 + Math.random() * 0.4) + (Math.random() - 0.5) * 3;
      one.vy = 1.5 + Math.random() * 2.5;
      one.spin = (Math.random() - 0.5) * 16;
    }
    const counts = {};
    for (const one of loose) {
      const n = counts[one.kind] ?? 0;
      if (n >= LOOSE) continue;
      counts[one.kind] = n + 1;
      pose.position.set(one.x, one.y, one.z);
      pose.quaternion.copy(one.turn);
      pose.scale.setScalar(one.size * Math.min(1, one.left / 0.6));
      stamp(sets[one.kind].free, n);
    }
    const clung = {}, wind = Math.min(1, Math.abs(speed) / 22);
    for (let i = held.length - 1; i >= 0; i--) {
      const one = held[i];
      one.age += dt * (one.age > one.flight ? 0.7 + wind * 0.6 : 1);
      if (one.age < one.flight + one.life) continue;
      held.splice(i, 1);
      root.updateWorldMatrix(true, false);
      const { x, y, z } = root.localToWorld(v.copy(one.to));
      free(one.kind, x, y + 0.15, z, (player.vx ?? 0) + sin * speed * 0.55 + (Math.random() - 0.5) * 3, 2.5 + wind * 3, (player.vz ?? 0) + cos * speed * 0.55 + (Math.random() - 0.5) * 3);
    }
    for (const one of held) {
      const n = clung[one.kind] ?? 0, t = Math.min(1, one.age / one.flight), late = Math.max(0, 1 - (one.flight + one.life - one.age) / 0.8);
      clung[one.kind] = n + 1;
      pose.position.lerpVectors(one.from, one.to, t);
      pose.position.y += Math.sin(t * Math.PI) * 0.7 + late * 0.05;
      // It flaps in the wind, and more so when it is about to let go
      const flap = t < 1 ? (1 - t) * 5 : Math.sin(one.age * 38 + one.phase) * (0.02 + wind * 0.07 + late * 0.35);
      pose.quaternion.copy(one.turn).multiply(turn.setFromAxisAngle(v.set(1, 0, 0), flap));
      pose.scale.setScalar(one.size);
      stamp(sets[one.kind].held, n);
    }
    if (warmup > 0) warmup--;
    for (const [kind, { free: mesh, held: other }] of Object.entries(sets)) {
      for (const [m, count] of [[mesh, counts[kind] ?? 0], [other, clung[kind] ?? 0]]) {
        if (!m) continue;
        m.count = Math.max(1, count);
        m.visible = count > 0 || warmup > 0;
        if (count) m.instanceMatrix.needsUpdate = true;
      }
    }
  }

  return { spill, update, loose, held, reset() { loose.length = held.length = 0; } };
}

export { createTrash };
