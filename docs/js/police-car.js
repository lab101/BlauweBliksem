import * as THREE from 'three/webgpu';
import { WheelGround } from './wheel-ground.js';
import { collideWithWreck } from './wreck-collisions.js';

const HALF_WIDTH = 0.9, HALF_LENGTH = 2.25, MASS = 3400;
const GRIP = 14, GAS = 8, BRAKE = 15; // m/s²
const FRICTION = 9;
const TRACK = 0.8, AXLE = 1.38; // half the distances between the wheels
const NOSE = 1.3, ROUND = 0.92; // the car as two balls
const FEEL = 0.07; // s between looks ahead
const SWERVES = [0, 0.18, -0.18, 0.38, -0.38, 0.7, -0.7, 1.15, -1.15];
const STUCK = 1.1, BACK_UP = 1.1; // s

const clamp = (v, low, high) => Math.max(low, Math.min(high, v));
const wrap = (angle) => Math.atan2(Math.sin(angle), Math.cos(angle));
const upward = new THREE.Vector3(0, 1, 0);
const contact = {};

// How far (x, z) is inside a vehicle's box with `extra` around it, with the way out in `out`
function insideBox(v, x, z, extra, out) {
  const dx = x - v.x, dz = z - v.z, sin = Math.sin(v.yaw), cos = Math.cos(v.yaw);
  const across = dx * cos - dz * sin, along = dx * sin + dz * cos;
  const depthX = v.halfWidth + extra - Math.abs(across), depthZ = v.half + extra - Math.abs(along);
  if (depthX <= 0 || depthZ <= 0) return 0;
  const a = depthX < depthZ ? Math.sign(across) || 1 : 0, b = a ? 0 : Math.sign(along) || 1;
  out.nx = a * cos + b * sin;
  out.nz = b * cos - a * sin;
  return Math.min(depthX, depthZ);
}

// One police car (or another, of the size given): drives to a point, round what is in the way, and gets knocked about
class PoliceCar {
  constructor({ x, z, heading }, world, { halfWidth = HALF_WIDTH, half = HALF_LENGTH, mass = MASS, track = TRACK, axle = AXLE } = {}) {
    this.track = track;
    this.axle = axle;
    this.world = world;
    this.x = this.prevX = x;
    this.z = this.prevZ = z;
    this.y = world.ground(x, z, 0);
    this.heading = heading;
    this.speed = this.vx = this.vz = this.spin = this.steer = 0;
    this.footing = new WheelGround();
    this.pitch = this.roll = this.rolled = 0;
    this.swerve = this.look = 0;
    this.stuck = this.backing = 0;
    this.braking = false;
    this.age = 0;
    this.halfWidth = halfWidth;
    this.half = half;
    this.mark = { x, z, r: 1.4 }; // what traffic brakes for
    // The shape collideWithWreck knows
    this.hull = {
      mass, halfWidth,
      body: { position: new THREE.Vector3(), half: new THREE.Vector3(0, 0, half - 0.4), rotation: new THREE.Quaternion(), radii: [0.5, 0.5], velocity: new THREE.Vector3(), angular: new THREE.Vector3(), still: 0 }
    };
  }

  get yaw() { return this.heading; }

  blocked(x, z, r) {
    return this.world.colliders(x, z, r).some((c) => this.world.contact(c, x, this.y + 1, z, r, contact));
  }

  // The turn away from (tx, tz) that keeps the road ahead free
  feel(turn, others) {
    const reach = 5 + Math.abs(this.speed) * 0.55;
    let best = 0, least = Infinity;
    for (const swerve of SWERVES) {
      const heading = this.heading + clamp(turn, -0.9, 0.9) + swerve, sin = Math.sin(heading), cos = Math.cos(heading);
      let cost = Math.abs(swerve - this.swerve * 0.3);
      for (let d = 3.4; d < reach; d += 2.6) {
        const x = this.x + sin * d, z = this.z + cos * d, near = 1.4 - d / reach;
        if (this.blocked(x, z, 1.05)) {
          cost += 7 * near;
          break;
        }
        if (others.some((v) => insideBox(v, x, z, 1.05, contact))) cost += 3.5 * near;
      }
      if (cost < least) [best, least] = [swerve, cost];
      if (!swerve && cost < 0.35) break;
    }
    this.swerve = best;
  }

  // goal: { x, z, speed }
  drive(dt, goal, others) {
    this.age += dt;
    const far = Math.hypot(goal.x - this.x, goal.z - this.z);
    let turn = far > 0.5 ? wrap(Math.atan2(goal.x - this.x, goal.z - this.z) - this.heading) : 0;
    this.look -= dt;
    if (this.look <= 0) {
      this.look = FEEL * (0.8 + Math.random() * 0.4);
      if (goal.speed > 1) this.feel(turn, others);
      else this.swerve = 0;
    }
    turn += this.swerve;

    let want = goal.speed * (Math.abs(turn) > 0.35 ? Math.max(0.28, Math.cos(Math.min(1.4, Math.abs(turn)))) : 1);
    if (Math.abs(this.swerve) > 0.6) want = Math.min(want, 9);
    this.stuck = goal.speed > 2 && Math.abs(this.speed) < 1 && !this.backing ? this.stuck + dt : 0;
    if (this.stuck > STUCK) this.backing = BACK_UP;
    if (this.backing > 0) {
      this.backing = Math.max(0, this.backing - dt);
      want = -6;
      turn = -turn;
    }
    const change = clamp(want - this.speed, -BRAKE * dt, GAS * dt);
    this.braking = change < -0.02;
    this.speed += change;
    const pace = Math.abs(this.speed), fastest = Math.min(pace / 4.6, GRIP / Math.max(pace, 3));
    const rate = clamp(turn * 4.2, -fastest, fastest) * Math.sign(this.speed || 1);
    this.steer += (clamp(turn * 1.2, -0.55, 0.55) - this.steer) * (1 - Math.exp(-dt * 9));
    this.heading += rate * dt;
    this.lean(dt, change / dt, rate);
    this.move(dt);
  }

  // Stands where it is, but can be knocked away
  stand(dt) {
    this.age += dt;
    this.speed -= clamp(this.speed, -BRAKE * dt, BRAKE * dt);
    this.braking = false;
    this.lean(dt, 0, 0);
    this.move(dt);
  }

  lean(dt, push, rate) {
    const soft = 1 - Math.exp(-dt * 7);
    this.pitch += (clamp(-push * 0.0045, -0.05, 0.07) - this.pitch) * soft;
    this.rolled += (clamp(this.speed * rate * 0.007, -0.1, 0.1) - this.rolled) * soft;
  }

  move(dt) {
    this.prevX = this.x;
    this.prevZ = this.z;
    const sin = Math.sin(this.heading), cos = Math.cos(this.heading);
    this.x += (sin * this.speed + this.vx) * dt;
    this.z += (cos * this.speed + this.vz) * dt;
    this.heading += this.spin * dt;
    const knock = Math.hypot(this.vx, this.vz), keep = knock ? Math.max(0, knock - FRICTION * dt) / knock : 0;
    this.vx *= keep;
    this.vz *= keep;
    this.spin *= Math.exp(-dt * 3);
    this.roll += (this.speed * dt) / 0.35;
  }

  // Pushed out along (nx, nz); keeps what speed it has along the surface
  push(nx, nz, depth, end, soft = 1) {
    this.x += nx * depth;
    this.z += nz * depth;
    const sin = Math.sin(this.heading), cos = Math.cos(this.heading);
    const into = (sin * this.speed + this.vx) * nx + (cos * this.speed + this.vz) * nz;
    if (into >= 0) return 0;
    const front = sin * nx + cos * nz;
    this.speed -= clamp(this.speed * front, -Infinity, 0) * front * soft;
    const slide = this.vx * nx + this.vz * nz;
    if (slide < 0) [this.vx, this.vz] = [this.vx - nx * slide, this.vz - nz * slide];
    this.spin += clamp((cos * nx - sin * nz) * end * -into * 0.05, -0.4, 0.4);
    return -into;
  }

  // Buildings and other vehicles. Returns how hard it hit
  collide(others) {
    let hardest = 0;
    for (const end of [1, -1]) {
      const at = () => [this.x + Math.sin(this.heading) * NOSE * end, this.z + Math.cos(this.heading) * NOSE * end];
      let [x, z] = at();
      for (const c of this.world.colliders(x, z, ROUND)) {
        if (!this.world.contact(c, x, this.y + 1, z, ROUND, contact)) continue;
        hardest = Math.max(hardest, this.push(contact.nx, contact.nz, contact.depth, end));
        [x, z] = at();
      }
      for (const v of others) {
        const depth = insideBox(v, x, z, ROUND, contact);
        if (!depth) continue;
        hardest = Math.max(hardest, this.push(contact.nx, contact.nz, Math.min(depth, 0.3), end, 0.7));
        [x, z] = at();
      }
    }
    return hardest;
  }

  // Runs into the player, both ways. Returns how hard
  meet(player) {
    const { hull } = this, { body } = hull;
    const sin = Math.sin(this.heading), cos = Math.cos(this.heading);
    hull.prevX = this.prevX;
    hull.prevZ = this.prevZ;
    body.position.set(this.x, this.y + 0.6, this.z);
    body.rotation.setFromAxisAngle(upward, this.heading);
    body.velocity.set(sin * this.speed + this.vx, 0, cos * this.speed + this.vz);
    body.angular.set(0, this.spin, 0);
    const hit = collideWithWreck(player, hull);
    this.x = body.position.x;
    this.z = body.position.z;
    if (!hit) return 0;
    this.speed = body.velocity.x * sin + body.velocity.z * cos;
    this.vx = body.velocity.x - sin * this.speed;
    this.vz = body.velocity.z - cos * this.speed;
    this.spin = body.angular.y;
    return hit;
  }

  settle(dt) {
    this.footing.update((x, z) => this.world.ground(x, z, this.y), this.x, this.z, this.heading, this.track, this.axle, dt);
    this.y = this.footing.y;
    this.mark.x = this.x;
    this.mark.z = this.z;
  }
}

export { PoliceCar, insideBox, HALF_LENGTH, HALF_WIDTH };
