import * as THREE from 'three/webgpu';
import { PLAYER_PUSH, spinMore, resolveVehicleContact, sweptVehicleContact, vehicleContact } from './vehicle-physics.js';

const ROOF = 1.4; // m: a wreck flying higher than this passes over
const SIZES = { person: [0.32, 0.32, 80], cyclist: [0.35, 0.85, 95] };

const arm = new THREE.Vector3();
const a = {}, b = {}, hit = {};

// The footprint of a wreck: a box along its length, as it lies
function wreckFootprint(wreck, out) {
  const { body } = wreck;
  arm.copy(body.half).applyQuaternion(body.rotation);
  const flat = Math.hypot(arm.x, arm.z);
  out.x = body.position.x;
  out.z = body.position.z;
  out.sin = flat > 0.01 ? arm.x / flat : 0;
  out.cos = flat > 0.01 ? arm.z / flat : 1;
  out.halfL = flat + 0.4;
  out.halfW = wreck.halfWidth;
  out.bottom = body.position.y - Math.abs(arm.y) - body.radii[0];
  return out;
}

// Keeps the player and a wreck apart and exchanges their momentum. Returns how hard they hit (m/s), 0 when they don't.
function collideWithWreck(player, wreck) {
  const { body } = wreck;
  wreckFootprint(wreck, b);
  b.prevX = wreck.prevX ?? b.x;
  b.prevZ = wreck.prevZ ?? b.z;
  wreck.prevX = b.x;
  wreck.prevZ = b.z;
  if (b.bottom > player.position.y + ROOF) return 0;

  const [halfW, halfL, mass] = SIZES[player.type] || [player.halfWidth ?? 0.86, player.halfLength ?? 2.18, player.mass ?? 1700];
  a.x = player.position.x;
  a.z = player.position.z;
  if (Math.hypot(a.x - b.x, a.z - b.z) > halfL + b.halfL + 4) return 0;
  a.prevX = player.prevX ?? a.x;
  a.prevZ = player.prevZ ?? a.z;
  a.sin = Math.sin(player.heading);
  a.cos = Math.cos(player.heading);
  a.halfW = halfW;
  a.halfL = halfL;
  a.mass = player.type === 'car' ? mass * PLAYER_PUSH : mass;
  a.vx = a.sin * (player.speed || 0) + (player.vx || 0);
  a.vz = a.cos * (player.speed || 0) + (player.vz || 0);
  a.angularVel = player.angularVel || 0;
  b.mass = wreck.mass;
  b.vx = body.velocity.x;
  b.vz = body.velocity.z;
  b.angularVel = body.angular.y;
  if (!sweptVehicleContact(a, b, hit) && !vehicleContact(a, b, hit)) return 0;

  const share = b.mass / (a.mass + b.mass);
  player.position.x = hit.ax + hit.nx * hit.depth * share;
  player.position.z = hit.az + hit.nz * hit.depth * share;
  body.position.x = hit.bx - hit.nx * hit.depth * (1 - share);
  body.position.z = hit.bz - hit.nz * hit.depth * (1 - share);
  wreck.prevX = body.position.x;
  wreck.prevZ = body.position.z;
  player.mesh?.position.copy(player.position);

  const spin = b.angularVel;
  const speed = resolveVehicleContact(a, b, hit);
  if (speed <= 0) return 0;
  spinMore(b, spin);
  body.still = 0;
  body.velocity.x = b.vx;
  body.velocity.z = b.vz;
  body.angular.y = b.angularVel;
  player.speed = a.vx * a.sin + a.vz * a.cos;
  if (player.type === 'car') {
    player.vx = a.vx - a.sin * player.speed;
    player.vz = a.vz - a.cos * player.speed;
    player.angularVel = a.angularVel;
    const kick = Math.min(12, hit.impulse / a.mass);
    player.pitchVel += (hit.nx * a.sin + hit.nz * a.cos) * kick * 0.16;
    player.rollVel -= (hit.nx * a.cos - hit.nz * a.sin) * kick * 0.2;
    player.heaveVel += Math.min(0.7, kick * 0.06);
  }
  wreck.hitX = hit.x;
  wreck.hitZ = hit.z;
  return speed;
}

function ballTouchesWreck(wreck, x, y, z, r) {
  wreckFootprint(wreck, b);
  const { body } = wreck;
  const dx = x - b.x, dz = z - b.z;
  return Math.abs(y - body.position.y) < Math.abs(arm.y) + body.radii[0] + 0.3 + r
    && Math.abs(dx * b.cos - dz * b.sin) < b.halfW + r && Math.abs(dx * b.sin + dz * b.cos) < b.halfL + r;
}

export { collideWithWreck, ballTouchesWreck };
