import * as THREE from 'three/webgpu';
import { breakableSites } from './breakable-sites.js';
import { createDebrisBodies } from './debris-bodies.js';
import { createInstanceRemover } from './instance-remover.js';
import { createPlantDamage } from './plant-damage.js';
import { FLOWERS } from './plant-shapes.js';
import { createTrash } from './trash.js';

const CELL = 16;
const SOLID_SPEED = 2; // m/s: slower than this, objects hold until pushed for PUSH_TIME
const PUSH_TIME = 0.35;

// energy: how much an object slows the car (m²/s²)
const KINDS = {
  signal: { energy: 34, sound: 1 },
  streetlight: { energy: 34, sound: 1 },
  lamppost: { energy: 16, sound: 0.8 },
  tree: { energy: 60, sound: 1 },
  planter: { energy: 55, sound: 1 },
  bench: { energy: 9, sound: 0.7 },
  hydrant: { energy: 12, sound: 0.8 },
  mailbox: { energy: 10, sound: 0.7 },
  cart: { energy: 24, sound: 1 },
  beacon: { energy: 10, sound: 0.7 },
  shelter: { energy: 40, sound: 1 },
  phonebox: { energy: 36, sound: 1 },
  pillarbox: { energy: 30, sound: 1 },
  bollard: { energy: 6, sound: 0.6 },
  pot: { energy: 4, sound: 0.5 },
  bin: { energy: 5, sound: 0.7 },
  trough: { energy: 9, sound: 0.8 },
  lightPost: { energy: 8, sound: 0.6 },
  meter: { energy: 5, sound: 0.6 },
  stack: { energy: 14, sound: 0.9, bursts: true },
  barricade: { energy: 3, sound: 0.55, bursts: true },
  fence: { energy: 5, sound: 0.6 },
  parkingSign: { energy: 14, sound: 0.8 },
  booth: { energy: 30, sound: 0.9 },
  hedge: { energy: 0, sound: 0, soft: true } // plant by plant, see plant-damage.js
};

const LEAVES = [0x4b6a29, 0x5a7a2f, 0x7b8c33, 0x3f5e25, 0x8d9b3d];
const HEDGE = [0x366e3b, 0x2f6034, 0x458248, 0x5a9150];
const WOOD = [0x5c5043, 0x8a6b45, 0xc49a63, 0x3f342a];
const METAL = [0x3b4046, 0x5b636b, 0x8d959c];
const STONE = [0x86837c, 0x9c9890, 0x6d6a64];
const SOIL = [0x241c14, 0x3a2b1d, 0x4a3826];
const GLASS = [0xfff1d6, 0xd9ecf2, 0xffffff];
const RED = [0xb3102a, 0xc8102e, 0x8f0c20];
const PAPER = [0xffffff, 0xf3efe2, 0xdfe8f5, 0xf6d9a8];

const cellKey = (ix, iz) => ix * 65536 + iz;

function createSiteGrid(sites) {
  const cells = new Map();
  for (const site of sites) {
    const key = cellKey(Math.floor(site.x / CELL), Math.floor(site.z / CELL));
    const cell = cells.get(key);
    if (cell) cell.push(site);
    else cells.set(key, [site]);
  }
  return function near(x, z, reach, found) {
    found.length = 0;
    for (let ix = Math.floor((x - reach) / CELL); ix <= Math.floor((x + reach) / CELL); ix++) {
      for (let iz = Math.floor((z - reach) / CELL); iz <= Math.floor((z + reach) / CELL); iz++) {
        for (const site of cells.get(cellKey(ix, iz)) || []) if (!site.broken) found.push(site);
      }
    }
    return found;
  };
}

// The point of a site closest to (x, z): its centre, or anywhere along its length or in its box
function closestPoint(site, x, z, out) {
  if (site.span) {
    const along = Math.max(-site.span, Math.min(site.span, (x - site.x) * site.ux + (z - site.z) * site.uz));
    out.x = site.x + site.ux * along;
    out.z = site.z + site.uz * along;
    return out;
  }
  out.x = site.hx ? Math.max(site.x - site.hx, Math.min(site.x + site.hx, x)) : site.x;
  out.z = site.hz ? Math.max(site.z - site.hz, Math.min(site.z + site.hz, z)) : site.z;
  return out;
}

const isGlowing = (material) => material.isMeshBasicNodeMaterial || Boolean(material.emissiveNode);

/**
 * Light poles, trees, hedges and other street furniture that break when the car or a donut hits them.
 * Call update(dt, car) every frame, with the car only while it is driven.
 */
function createBreakables({ scene, roots, treeField, particles, groundAt, onImpact }) {
  const sites = [...breakableSites];
  treeField.forEachTree((tree, x, y, z, size, radius) => {
    sites.push({ kind: 'tree', x, y, z, r: radius, height: 9 * size, size, tree });
  });
  const near = createSiteGrid(sites);
  const remover = createInstanceRemover(roots, scene);
  const bodies = createDebrisBodies(scene, groundAt);
  const plants = createPlantDamage({ particles, groundAt, petalsOf: (kind) => FLOWERS[kind] }), trash = createTrash({ scene, groundAt });
  let crushed = 0;
  const nearby = [];
  const point = { x: 0, z: 0 };
  const fountains = [];
  const push = new THREE.Vector3();
  const turn = new THREE.Vector3();

  const piecesOf = (matrices) => matrices.flatMap((matrix) => remover.parts(matrix)
    .filter(({ material }) => !isGlowing(material)).map((part) => ({ ...part, matrix })));

  // Build the meshes for falling pieces now, so nothing has to compile at the first hit
  const kinds = new Set();
  for (const site of breakableSites) {
    if (kinds.has(site.kind) || !site.bodies) continue;
    kinds.add(site.kind);
    for (const body of site.bodies) piecesOf(body.matrices).forEach(bodies.prepare);
  }
  for (const type of treeField.types) bodies.prepare({ ...type, tree: true });

  // A hit at bumper height kicks the foot of a piece forward, so its top falls back.
  function throwPieces(site, vx, vz) {
    const speed = Math.hypot(vx, vz) || 1;
    site.bodies.forEach((body, index) => {
      const pieces = piecesOf(body.matrices);
      const half = Math.max(0.2, Math.hypot(body.b[0] - body.a[0], body.b[1] - body.a[1], body.b[2] - body.a[2]) / 2);
      if (KINDS[site.kind].bursts) {
        const share = 0.35 + Math.random() * 0.5;
        push.set(vx * share + (Math.random() - 0.5) * 4, 2 + Math.random() * 3 + speed * 0.1, vz * share + (Math.random() - 0.5) * 4);
        turn.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(6 + speed * 0.4);
      } else if (index === 0) {
        const lever = Math.max(0, half - 0.5);
        const kick = Math.min(speed, 26) * 0.9 / (1 + 3 * lever * lever / (half * half));
        push.set(vx / speed * kick, 1.6 + speed * 0.06, vz / speed * kick);
        turn.set(-vz, 0, vx).multiplyScalar(3 * lever / (half * half) * kick / speed);
      } else {
        push.set(vx * 0.12 + Math.random() * 2 - 1, Math.random() * 1.5, vz * 0.12 + Math.random() * 2 - 1);
        turn.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(3);
      }
      turn.x += (Math.random() - 0.5) * 0.5;
      turn.z += (Math.random() - 0.5) * 0.5;
      bodies.add({
        pieces, a: body.a, b: body.b, ra: body.r, velocity: push, spin: turn,
        onLand: (x, z) => {
          const y = groundAt(x, z);
          particles.dust(6, { x, y: y + 0.2, z, color: 0xa39c90, alpha: 0.3 });
          if (site.kind !== 'mailbox' && site.kind !== 'bench' && site.kind !== 'barricade' && site.kind !== 'stack') particles.sparks(18, { x, y: y + 0.1, z, ground: y, burst: 5 });
        }
      });
    });
    for (const body of site.bodies) body.matrices.forEach(remover.remove);
  }

  function breakTree(site, vx, vz) {
    const { x, y, z, size, r } = site;
    const speed = Math.hypot(vx, vz) || 1;
    const fallen = treeField.fell(site.tree);
    const crown = { x, y: y + 6 * size, z, ground: groundAt(x, z), spread: 3 * size, rise: 2.4 * size, colors: LEAVES, size: [0.09, 0.2], life: [3, 7] };
    particles.leaves(480, { ...crown, vx: vx * 0.12, vz: vz * 0.12, burst: 2.5, up: 2 });
    // It tips over to the side that was hit less, out of the driver's view
    const side = Math.random() < 0.5 ? -1 : 1;
    const dx = vx / speed * 0.6 + vz / speed * side, dz = vz / speed * 0.6 - vx / speed * side;
    const rate = 0.7 + Math.min(1, speed * 0.03);
    bodies.add({
      pieces: [fallen], a: [x, y, z], b: [x, y + 7.5 * size, z], ra: r, rb: 1.3 * size, bounce: 0.12,
      velocity: push.set(vx * 0.12 + dx * rate * 2, 1, vz * 0.12 + dz * rate * 2), spin: turn.set(dz * rate, 0, -dx * rate),
      onLand: (lx, lz) => {
        const ground = groundAt(lx, lz);
        particles.leaves(380, { ...crown, x: lx, y: ground + 1.2, z: lz, ground, rise: 1.2, burst: 4, up: 4 });
        particles.dust(14, { x: lx, y: ground + 0.4, z: lz, spread: 2.5 * size, size: [1.2, 2.6], color: 0x9a9080, alpha: 0.3 });
      }
    });
  }

  function particlesFor(site, x, y, z, vx, vz) {
    const ground = groundAt(site.x, site.z);
    const speed = Math.hypot(vx, vz);
    const force = 0.6 + Math.min(1, speed / 20);
    const at = { x, y, z, ground, vx: vx * 0.55, vz: vz * 0.55, burst: 3 + speed * 0.15 };
    const n = (count) => Math.round(count * force);
    const glassAt = (lamp, count) => particles.chunks(n(count), {
      ...at, x: lamp.x, y: lamp.y, z: lamp.z, vx: vx * 0.15, vz: vz * 0.15, spread: 0.3, size: [0.03, 0.09], shape: [1, 0.2, 1], colors: GLASS
    });
    const dust = (count, color = 0xa39c90) => particles.dust(n(count), { x, y: ground + 0.4, z, vx: vx * 0.25, vz: vz * 0.25, color });
    switch (site.kind) {
      case 'signal':
      case 'streetlight':
      case 'lamppost':
        particles.sparks(n(170), { ...at, burst: 6 + speed * 0.25, up: 7 });
        particles.chunks(n(60), { ...at, size: [0.04, 0.14], shape: [1, 0.5, 1.6], colors: METAL });
        particles.chunks(n(45), { ...at, y: ground + 0.1, size: [0.06, 0.18], colors: STONE });
        for (const lamp of site.lights || []) {
          glassAt(lamp, 40);
          particles.sparks(n(40), { x: lamp.x, y: lamp.y, z: lamp.z, ground, burst: 4, up: 2 });
        }
        dust(12);
        break;
      case 'tree':
        particles.chunks(n(150), { ...at, spread: site.r + 0.2, rise: 0.7, size: [0.05, 0.16], shape: [0.5, 0.5, 2.6], colors: WOOD });
        particles.chunks(n(30), { ...at, y: ground + 0.1, size: [0.04, 0.12], colors: SOIL });
        dust(12, 0x8f8270);
        break;
      case 'bin':
        particles.leaves(n(70), { ...at, y: ground + 0.8, burst: 3, up: 7, size: [0.06, 0.16], life: [3, 6], colors: PAPER });
        particles.chunks(n(30), { ...at, y: ground + 0.7, up: 6, size: [0.02, 0.06], colors: [0x5a4016, 0x8a6b45, 0x3a2b1d, 0xd8d2c0] });
        break;
      case 'barricade':
        particles.chunks(n(60), { ...at, spread: 0.6, size: [0.03, 0.1], shape: [0.5, 0.4, 3], colors: [0xff5518, 0xf4f6f8, 0xc49a63] });
        dust(3);
        break;
      case 'stack':
        particles.chunks(n(60), { ...at, spread: 0.4, size: [0.05, 0.16], shape: [1, 0.3, 1.4], colors: [0xff5518, 0xf4f6f8] });
        particles.dust(26, { x: site.x, y: ground + 0.8, z: site.z, spread: 1, size: [1.2, 3], color: 0xf2f6f8, alpha: 0.4 });
        break;
      case 'planter':
        particles.chunks(n(90), { ...at, spread: 0.9, size: [0.08, 0.3], colors: STONE });
        particles.chunks(n(90), { ...at, spread: 0.9, size: [0.03, 0.1], up: 6, colors: SOIL });
        particles.leaves(n(150), { ...at, spread: 1, up: 6, size: [0.1, 0.24], colors: HEDGE });
        dust(18);
        break;
      case 'pot':
        particles.chunks(n(40), { ...at, spread: 0.3, size: [0.04, 0.14], colors: [0xa85a34, 0x8a4628, 0xc98a5a] });
        particles.chunks(n(40), { ...at, spread: 0.3, size: [0.03, 0.07], up: 4, colors: SOIL });
        particles.leaves(n(50), { ...at, spread: 0.5, up: 5, size: [0.08, 0.18], colors: HEDGE });
        break;
      case 'trough':
        particles.chunks(n(50), { ...at, spread: 0.7, size: [0.04, 0.12], shape: [0.6, 0.4, 4], colors: WOOD });
        particles.chunks(n(50), { ...at, spread: 0.7, size: [0.03, 0.08], up: 5, colors: SOIL });
        particles.leaves(n(90), { ...at, spread: 0.8, up: 5, size: [0.08, 0.2], colors: HEDGE });
        break;
      case 'lightPost':
        particles.chunks(n(40), { ...at, y: ground + 2.4, spread: 2.2, up: 2, size: [0.02, 0.06], colors: [0xffdca0, 0xfff1d6] });
        particles.sparks(n(50), { ...at, y: ground + 2.4 });
        break;
      case 'meter':
        particles.sparks(n(40), at);
        particles.chunks(n(30), { ...at, y: ground + 1, size: [0.02, 0.04], shape: [1, 0.3, 1], up: 5, colors: [0xd5dade, 0xc9a24a] });
        break;
      case 'bench':
        particles.chunks(n(70), { ...at, spread: 0.8, size: [0.05, 0.12], shape: [0.6, 0.4, 5], colors: [0x34503a, 0x46684d, 0xc49a63] });
        dust(6);
        break;
      case 'hydrant':
        particles.chunks(n(26), { ...at, size: [0.04, 0.12], colors: [0xb8241e, 0x8d959c] });
        particles.sparks(n(40), at);
        fountains.push({ x: site.x, y: ground + 0.1, z: site.z, left: 14, due: 0 });
        break;
      case 'mailbox':
        particles.leaves(n(150), { ...at, y: ground + 1, burst: 4, up: 7, size: [0.16, 0.3], life: [4, 8], colors: PAPER });
        particles.sparks(n(40), at);
        particles.chunks(n(20), { ...at, colors: [0x183c7a, 0x2a55a0] });
        break;
      case 'beacon':
      case 'bollard':
        particles.sparks(n(50), at);
        particles.chunks(n(30), { ...at, size: [0.04, 0.12], colors: METAL });
        break;
      case 'shelter':
        particles.chunks(n(220), { ...at, y: ground + 1.4, spread: 1.4, rise: 1, up: 6, size: [0.04, 0.14], shape: [1, 0.15, 1], colors: GLASS });
        particles.chunks(n(50), { ...at, spread: 1, colors: METAL });
        particles.sparks(n(70), at);
        dust(10);
        break;
      case 'phonebox':
        particles.chunks(n(130), { ...at, y: ground + 1.4, spread: 0.5, rise: 0.9, up: 6, size: [0.03, 0.12], shape: [1, 0.15, 1], colors: GLASS });
        particles.chunks(n(60), { ...at, spread: 0.5, size: [0.05, 0.16], colors: RED });
        particles.sparks(n(60), at);
        break;
      case 'pillarbox':
        particles.leaves(n(150), { ...at, y: ground + 1, burst: 4, up: 7, size: [0.16, 0.3], life: [4, 8], colors: PAPER });
        particles.chunks(n(40), { ...at, colors: RED });
        particles.sparks(n(40), at);
        break;
      case 'cart':
        particles.chunks(n(110), { ...at, y: ground + 1, spread: 0.8, up: 7, size: [0.05, 0.16], shape: [1, 1, 2], colors: [0xb5532a, 0xe0a04a, 0xf0bf20, 0xd13120, 0xced2c4] });
        particles.leaves(n(60), { ...at, y: ground + 1.2, up: 7, size: [0.14, 0.24], colors: PAPER });
        particles.sparks(n(60), at);
        dust(10);
        break;
    }
  }

  let smashed = () => {};
  function smash(site, x, y, z, vx, vz, byPlayer = true, car = null) {
    if (site.broken) return;
    site.broken = true;
    for (const light of site.lights || []) light.broken = true;
    particlesFor(site, x, y, z, vx, vz);
    if (site.kind === 'tree') breakTree(site, vx, vz);
    else if (site.bodies) throwPieces(site, vx, vz);
    site.loose?.forEach(remover.remove);
    site.onBreak?.(true);
    if (site.kind === 'bin') trash.spill(site.x, site.y, site.z, vx, vz, car);
    // A tree standing in a planter goes with it
    if (site.kind === 'planter') {
      for (const other of near(site.x, site.z, 3, [])) {
        if (other.kind === 'tree' && Math.abs(other.x - site.x) <= site.hx && Math.abs(other.z - site.z) <= site.hz) smash(other, other.x, y, other.z, vx, vz, byPlayer);
      }
    }
    const { sound } = KINDS[site.kind];
    if (byPlayer) smashed(site);
    if (sound) onImpact(site, x, y, z, Math.max(5, Math.hypot(vx, vz)) * sound);
  }

  function hitWithCar(site, car, dt) {
    if (site.kind === 'hedge') return;
    const halfWidth = car.halfWidth + 0.09, halfLength = car.halfLength + 0.07;
    const sin = Math.sin(car.heading), cos = Math.cos(car.heading);
    closestPoint(site, car.position.x, car.position.z, point);
    const dx = point.x - car.position.x, dz = point.z - car.position.z;
    const across = dx * cos - dz * sin, along = dx * sin + dz * cos;
    const gapX = Math.max(0, Math.abs(across) - halfWidth), gapZ = Math.max(0, Math.abs(along) - halfLength);
    const radius = site.r || 0.05;
    if (gapX * gapX + gapZ * gapZ >= radius * radius) return;

    const kind = KINDS[site.kind];
    const vx = sin * car.speed + (car.vx || 0), vz = cos * car.speed + (car.vz || 0);
    const speed = Math.hypot(vx, vz);
    if (speed < SOLID_SPEED && !kind.soft) {
      site.pushed = (site.pushed || 0) + dt;
      if (site.pushed < PUSH_TIME) {
        // Hold the car against it, along whichever side it touches
        const front = Math.abs(along) - halfLength > Math.abs(across) - halfWidth;
        const depth = radius - (front ? Math.abs(along) - halfLength : Math.abs(across) - halfWidth);
        const sign = -Math.sign(front ? along : across) * Math.min(depth, 0.2);
        car.position.x += (front ? sin : cos) * sign;
        car.position.z += (front ? cos : -sin) * sign;
        if (front && car.speed * along > 0) car.speed = 0;
        return;
      }
    }
    if (kind.soft && speed < 0.5) return;
    const x = car.position.x + cos * Math.max(-halfWidth, Math.min(halfWidth, across)) + sin * Math.max(-halfLength, Math.min(halfLength, along));
    const z = car.position.z - sin * Math.max(-halfWidth, Math.min(halfWidth, across)) + cos * Math.max(-halfLength, Math.min(halfLength, along));
    const least = Math.max(speed, 3) / (speed || 1);
    smash(site, x, car.position.y + 0.55, z, (speed ? vx : sin) * least, (speed ? vz : cos) * least, true, car);

    const keep = Math.max(0.35, Math.sqrt(Math.max(0, 1 - kind.energy / Math.max(speed * speed, 1))));
    car.speed *= keep;
    car.vx *= keep;
    car.vz *= keep;
    const jolt = Math.min(1, kind.energy / 60) * Math.min(1, speed / 15);
    const end = Math.sign(along) || 1;
    car.angularVel -= across / halfWidth * end * jolt * 0.9;
    car.pitchVel += end * jolt * 1.6;
    car.heaveVel += jolt * 0.9;
  }

  function updateFountains(dt) {
    for (let i = fountains.length - 1; i >= 0; i--) {
      const f = fountains[i];
      f.left -= dt;
      f.due += dt * 170 * Math.min(1, f.left / 3);
      const count = Math.floor(f.due);
      f.due -= count;
      const power = 6 + 7 * Math.min(1, f.left / 3);
      if (count) particles.water(count, { ...f, ground: f.y, vy: power, spread: 0.1, burst: 1.5, up: 1, size: [0.05, 0.1], shape: [1, 1, 3], life: [1.4, 2.4], colors: [0xdff1fa, 0xb9dcec, 0xffffff] });
      if (Math.random() < dt * 8) particles.dust(1, { x: f.x, y: f.y + 2.5, z: f.z, spread: 1, size: [1.5, 3], color: 0xe6f2f7, alpha: 0.2 });
      if (f.left <= 0) fountains.splice(i, 1);
    }
  }

  // vehicle: what the player drives or flies
  function update(dt, car, vehicle = car) {
    if (car) {
      const down = plants.press(car);
      if (down) {
        car.speed *= Math.max(0.97, 1 - down * 0.0025);
        if ((crushed += down) > 8) { crushed = 0; smashed({ kind: 'hedge' }); }
      }
      for (const site of near(car.position.x, car.position.z, car.halfLength + 4, nearby)) {
        if (Math.abs(site.y - car.position.y) < 2) hitWithCar(site, car, dt);
      }
      if (Math.abs(car.speed) > 3) {
        const sin = Math.sin(car.heading), cos = Math.cos(car.heading);
        const nose = (car.halfLength - 2.18) * Math.sign(car.speed);
        bodies.shove(car.position.x + sin * nose, car.position.z + cos * nose, 1.6, sin * car.speed, cos * car.speed);
      }
    }
    updateFountains(dt);
    bodies.update(dt);
    if (vehicle) trash.update(dt, vehicle);
  }

  // Breaks the first object a ball of radius r touches
  function hitWithBall(x, y, z, r, vx, vz, byPlayer = true) {
    for (const site of near(x, z, 6, nearby)) {
      if (y - r > site.y + site.height || y + r < site.y) continue;
      closestPoint(site, x, z, point);
      if ((point.x - x) ** 2 + (point.z - z) ** 2 > (r + (site.r || 0)) ** 2) continue;
      if (site.kind === 'hedge') {
        if (plants.blow(point.x, site.y, point.z, 1.15, vx, vz)) return site;
        continue;
      }
      smash(site, point.x, y, point.z, vx, vz, byPlayer);
      return site;
    }
    return null;
  }

  // Everything whole again
  function reset() {
    for (const site of sites) {
      if (!site.broken) continue;
      site.broken = false;
      site.pushed = 0;
      site.onBreak?.(false);
      for (const light of site.lights || []) light.broken = false;
    }
    remover.restore();
    plants.reset();
    trash.reset();
    treeField.replant();
    fountains.length = bodies.bodies.length = 0;
  }

  return {
    update, hitWithBall, reset, sites, bodies, trash,
    // listen(site) for everything the player breaks
    onPlayer(listen) { smashed = listen; }
  };
}

export { createBreakables, createSiteGrid };
