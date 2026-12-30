import * as THREE from 'three/webgpu';
import { RoadWalker } from './creature-walk.js';
import { MissileAim } from './missile-aim.js';
import { collideWithWreck } from './wreck-collisions.js';

const LOST = 520; // m from the player: it leaps away and comes down nearer
const DROP = 55, FALL = 24, LEAP = 45; // m, m/s²
const RANGE = 135, WIND_UP = 0.8;
const METER_TIME = 14; // s its damage stays on screen after a hit

// Something big that walks the streets towards the player, crushes what it steps on and throws fluffy missiles. It
// arrives from the sky and leaves with a leap; in between it only moves by walking.
function createGiantCreature(kind, { scene, edges, wrecks, particles, breakables, explosions, groundAt, missiles, onStep, onBurst }) {
  const model = kind.createModel();
  const { root } = model;
  scene.add(root);
  const roads = edges.filter((e) => e.len > 30 && (e.wide ?? e.lanes.length > 1));
  const walker = new RoadWalker(edges, kind);
  const obstacle = { x: 0, z: 0, r: kind.footprint };
  const feet = [0, 1].map(() => ({
    halfWidth: kind.foot[0], mass: 60000,
    body: { position: new THREE.Vector3(), half: new THREE.Vector3(), rotation: new THREE.Quaternion(), radii: [0.5, 0.5], velocity: new THREE.Vector3(), angular: new THREE.Vector3(), still: 0 }
  }));
  const aiming = new MissileAim();
  const stance = { phase: 0, flinch: 0, aim: 0, air: 0 };

  let state = 'away', away = kind.delay, ground = 0, height = 0, fall = 0;
  let health = kind.health, shown = 0, reload = kind.reload, warmup = 3;

  function arrive(player) {
    const { x: px, z: pz } = player.position;
    const sin = Math.sin(player.heading), cos = Math.cos(player.heading);
    let edge = null, most = -Infinity;
    for (const e of roads) {
      const mx = e.sx + e.dx * e.len / 2, mz = e.sz + e.dz * e.len / 2;
      const distance = Math.hypot(mx - px, mz - pz);
      if (distance < kind.near || distance > kind.far) continue;
      const score = ((mx - px) * sin + (mz - pz) * cos) / distance + e.lanes.length * 0.2 + Math.random() * 0.6;
      if (score > most) [edge, most] = [e, score];
    }
    if (!edge) return;
    walker.place(edge);
    ground = groundAt(walker.x, walker.z);
    height = DROP;
    fall = 0;
    health = kind.health;
    shown = 0;
    reload = kind.reload;
    state = 'landing';
  }

  function gone(time) {
    state = 'away';
    away = time;
    root.visible = false;
    unblock();
  }

  function unblock() {
    const at = wrecks.indexOf(obstacle);
    if (at >= 0) wrecks.splice(at, 1);
  }

  function leapAway() {
    if (state === 'away' || state === 'leaping') return;
    state = 'leaping';
    fall = 0;
    unblock();
  }

  function stomp(x, z, size, player) {
    const y = groundAt(x, z), push = kind.speed * 1.5;
    const sin = Math.sin(walker.heading) * push, cos = Math.cos(walker.heading) * push;
    particles.dust(Math.round(9 * size), { x, y: y + 0.3, z, spread: 1.4 * size, burst: 4.5 * size, size: [size, 2 * size], alpha: 0.35, drag: 3, life: [0.6, 1.4], color: 0xb0a698 });
    particles.chunks(Math.round(12 * size), { x, y: y + 0.4, z, ground: y, spread: size, burst: 4, up: 4, size: [0.06, 0.2], colors: kind.fluff });
    explosions.gather(x, z);
    explosions.hitWithBall(x, y + 0.6, z, 1.2 * size, sin, cos, false);
    breakables.hitWithBall(x, y + 1, z, 1.3 * size, sin, cos, false);
    const distance = Math.hypot(player.position.x - x, player.position.z - z);
    if (player.type === 'car') player.heaveVel += size * Math.max(0, 1 - distance / 55);
    onStep(x, y, z, size, distance);
  }

  function walk(dt, player) {
    const pace = (1 - 0.35 * stance.flinch) * (1 - 0.7 * stance.aim);
    const before = Math.floor(stance.phase / Math.PI + 0.5);
    stance.phase += walker.step(dt, player.position.x, player.position.z, pace) * Math.PI * 2 / kind.stride;
    const step = Math.floor(stance.phase / Math.PI + 0.5);
    // Kerbs and slopes are taken smoothly
    ground += (groundAt(walker.x, walker.z) - ground) * (1 - Math.exp(-dt * 6));
    return step === before ? null : feet[step & 1 ? 0 : 1];
  }

  function shoot(dt, player, hostile) {
    const { x, z } = player.position;
    const distance = Math.hypot(x - walker.x, z - walker.z);
    const ready = hostile && distance < RANGE && distance > 6;
    reload -= dt;
    const winding = ready && reload < WIND_UP;
    stance.aim += ((winding ? 1 : 0) - stance.aim) * (1 - Math.exp(-dt * 7));
    if (!ready) reload = Math.max(reload, WIND_UP);
    if (reload > 0) return;
    reload = kind.reload * (0.8 + Math.random() * 0.4);
    const dx = (x - walker.x) / distance, dz = (z - walker.z) / distance;
    missiles.launch(kind, walker.x + dx * kind.muzzle[1], ground + kind.muzzle[0], walker.z + dz * kind.muzzle[1], player, aiming.next());
  }

  function place() {
    const { x, z, heading } = walker;
    root.position.set(x, ground + height, z);
    root.rotation.y = heading;
    const sin = Math.sin(heading), cos = Math.cos(heading);
    model.pose(stance).forEach(({ across, along, up }, i) => {
      const { position, half } = feet[i].body;
      position.set(x + across * cos + along * sin, ground + height + up + 0.5, z - across * sin + along * cos);
      half.set(sin * kind.foot[1], 0, cos * kind.foot[1]);
    });
    obstacle.x = x;
    obstacle.z = z;
  }

  function burst() {
    const { x, z } = walker, size = kind.size;
    for (const [part, count] of [[0.13, 90], [0.4, 190], [0.7, 110]]) {
      particles.chunks(count, { x, y: ground + kind.height * part, z, ground, spread: 3 * size, burst: 8, up: 6, size: [0.2 * size, 0.85 * size], shape: [1, 0.35, 1], life: [5, 10], colors: kind.fluff });
    }
    particles.dust(40, { x, y: ground + kind.height * 0.35, z, spread: 5 * size, burst: 5, size: [2 * size, 4.5 * size], alpha: 0.4, drag: 1.5, life: [1, 2.6], color: kind.fluff[1] });
    particles.sparks(140, { x, y: ground + kind.height * 0.5, z, ground, spread: 2, burst: 14, up: 12, size: [0.05, 0.1], life: [0.8, 2], colors: [0xffd257, 0xfff2b8, 0xffa62b] });
    gone(kind.delay);
    onBurst(kind, x, ground + kind.height * 0.4, z);
  }

  // A donut of radius r at (x, y, z): returns whether it hit
  function hitWithBall(bx, by, bz, r, power = 1) {
    if (state === 'away' || state === 'leaping') return false;
    const dx = bx - walker.x, dz = bz - walker.z, up = by - root.position.y;
    const sin = Math.sin(walker.heading), cos = Math.cos(walker.heading);
    const across = Math.abs(dx * cos - dz * sin), along = Math.abs(dx * sin + dz * cos);
    const part = kind.hitBoxes.find(([top]) => up < top);
    if (!part || across > part[1] + r || along > part[2] + r) return false;
    particles.chunks(20, { x: bx, y: by, z: bz, ground, burst: 6, up: 5, size: [0.1, 0.32], shape: [1, 0.4, 1], colors: kind.fluff });
    stance.flinch = 1;
    shown = METER_TIME;
    health -= power;
    if (health <= 0) burst();
    return true;
  }

  function summon() {
    if (state === 'away') away = 0;
  }

  function update(dt, player, hostile, mayCome) {
    if (warmup > 0) {
      warmup--; // Drawn at the start, so its shaders compile
      return;
    }
    if (state === 'away') {
      root.visible = false;
      if (!mayCome) return;
      away -= dt;
      if (away > 0) return;
      away = 1;
      arrive(player);
      if (state === 'away') return;
    }
    shown = Math.max(0, shown - dt);
    stance.flinch = Math.max(0, stance.flinch - dt * 2.2);
    let foot = null, landed = false;
    if (state === 'landing') {
      fall += FALL * dt;
      height = Math.max(0, height - fall * dt);
      if (!height) {
        state = 'walking';
        landed = true;
        wrecks.push(obstacle);
      }
    } else if (state === 'leaping') {
      fall += LEAP * dt;
      height += fall * dt;
      if (height > 160) return gone(kind.delay);
    } else {
      foot = walk(dt, player);
      shoot(dt, player, hostile);
      if (Math.hypot(player.position.x - walker.x, player.position.z - walker.z) > LOST) leapAway();
    }
    stance.air += ((height > 0.5 ? 1 : 0) - stance.air) * (1 - Math.exp(-dt * 9));
    place();
    root.visible = true;
    if (landed) for (const { body } of feet) stomp(body.position.x, body.position.z, kind.size * 1.5, player);
    if (foot) stomp(foot.body.position.x, foot.body.position.z, kind.size, player);
    if (height < 1 && player.type !== 'helicopter') for (const f of feet) collideWithWreck(player, f);
  }

  return {
    root, kind, update, summon, hitWithBall, leapAway,
    get position() { return state === 'away' ? null : { x: walker.x, z: walker.z }; },
    get health() { return Math.max(0, health / kind.health); },
    get target() { return state === 'walking' ? { source: kind, x: walker.x, z: walker.z, aimY: root.position.y + kind.height * 0.45 } : null; },
    get meterShown() { return shown > 0 && state !== 'away'; }
  };
}

export { createGiantCreature };
