import * as THREE from 'three/webgpu';
import { uniform } from 'three/tsl';
import { portalClock } from './portal-clock.js';
import { HALF, HEIGHT, frameGeometry, frameMaterial, gateGeometry, gateMaterial } from './portal-model.js';
import { collideWithWreck } from './wreck-collisions.js';

const ACTIVE = 160; // m from the player where a portal throws sparks
const REST = 1.5; // s after a jump before the next

const solid = (x, z, along, half) => ({
  x, z, halfWidth: 0.75, mass: 1e8,
  body: { position: new THREE.Vector3(x, 0.8, z), half: along.clone().multiplyScalar(half), rotation: new THREE.Quaternion(), radii: [0.8, 0.8], velocity: new THREE.Vector3(), angular: new THREE.Vector3(), still: 0 }
});

// Portals at `sites` { x, z, heading (towards the side you come out on), name }. While open, a car on nitro drives in
// and comes out of another one; otherwise they are solid.
function createPortals({ scene, sites, particles, groundAt, onPass, onBlocked, random = Math.random }) {
  const uniforms = { open: uniform(0), left: uniform(0) };
  const frame = new THREE.InstancedMesh(frameGeometry(), frameMaterial(uniforms), sites.length);
  const gate = new THREE.InstancedMesh(gateGeometry(), gateMaterial(uniforms), sites.length);
  const pose = new THREE.Object3D();
  const portals = sites.map((site, i) => {
    const y = groundAt(site.x, site.z);
    const sin = Math.sin(site.heading), cos = Math.cos(site.heading);
    pose.position.set(site.x, y, site.z);
    pose.rotation.y = site.heading;
    pose.updateMatrix();
    frame.setMatrixAt(i, pose.matrix);
    gate.setMatrixAt(i, pose.matrix);
    const across = new THREE.Vector3(cos, 0, -sin), reach = HALF + 0.7;
    return {
      ...site, y, sin, cos,
      whole: [solid(site.x, site.z, across, reach)],
      posts: [-1, 1].map((side) => solid(site.x + cos * side * reach, site.z - sin * side * reach, across, 0.3))
    };
  });
  for (const mesh of [frame, gate]) {
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    scene.add(mesh);
  }

  const state = { open: false, portals };
  let clock = 0, rest = 0, due = 0, warned = 0;

  // The nose of the car touches the gate from either side, moving into it
  function enters(p, player) {
    const dx = player.position.x - p.x, dz = player.position.z - p.z;
    const ahead = dx * p.sin + dz * p.cos, across = dx * p.cos - dz * p.sin;
    const vx = Math.sin(player.heading) * player.speed + (player.vx || 0), vz = Math.cos(player.heading) * player.speed + (player.vz || 0);
    return Math.abs(across) < HALF - 0.4 && Math.abs(ahead) < (player.halfLength ?? 2.2) + 1.2 && (vx * p.sin + vz * p.cos) * ahead < 0;
  }

  function pass(from, player) {
    const others = portals.filter((p) => p !== from);
    const to = others[Math.floor(random() * others.length)];
    const away = (player.halfLength ?? 2.2) + 2.5;
    rest = REST;
    onPass({ x: to.x + to.sin * away, z: to.z + to.cos * away, heading: to.heading, y: to.y }, to);
    for (const p of [from, to]) {
      particles.sparks(110, { x: p.x, y: p.y + HEIGHT * 0.45, z: p.z, ground: p.y, spread: 2.5, vx: p.sin * 5, vz: p.cos * 5, burst: 9, up: 7, size: [0.03, 0.07], colors: [0x54c1ff, 0xd8f1ff, 0x2b7bff] });
    }
  }

  function update(dt, player, nitro) {
    clock += dt;
    rest -= dt;
    warned -= dt;
    const { open, left, blades } = portalClock(clock);
    state.open = open;
    uniforms.open.value = blades * blades * (3 - 2 * blades);
    uniforms.left.value = left;
    if (player.type === 'helicopter') return;
    for (const p of portals) {
      const distance = Math.hypot(player.position.x - p.x, player.position.z - p.z);
      if (distance > ACTIVE) continue;
      if (open) {
        for (due += dt * 9; due >= 1; due--) {
          const across = random() < 0.5 ? -HALF : HALF;
          particles.sparks(2, { x: p.x + p.cos * across, y: p.y + random() * 5, z: p.z - p.sin * across, ground: p.y, burst: 2.5, up: 1.5, size: [0.03, 0.06], colors: [0x54c1ff, 0xe4f6ff] });
        }
      }
      if (distance > 16) continue;
      const passable = open && nitro && player.type === 'car';
      if (passable && rest <= 0 && enters(p, player)) return pass(p, player);
      for (const part of passable ? p.posts : p.whole) {
        part.body.position.set(part.x, p.y + 0.8, part.z);
        part.body.velocity.set(0, 0, 0);
        part.prevX = part.x;
        part.prevZ = part.z;
        const speed = collideWithWreck(player, part);
        if (speed > 1.5 && warned <= 0) {
          warned = 1;
          onBlocked(open, speed);
        }
      }
    }
  }

  return Object.assign(state, { update });
}

export { createPortals };
