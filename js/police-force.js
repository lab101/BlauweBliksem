import { ArrestScreen } from './arrest-screen.js';
import { ChaseRoutes } from './chase-routes.js';
import { HALF_LENGTH, HALF_WIDTH, PoliceCar } from './police-car.js';
import { createPoliceFleet } from './police-fleet.js';
import { createPoliceSiren } from './police-siren.js';
import { CLOSE, tactic } from './police-tactics.js';
import { createWantedMeter } from './wanted-meter.js';
import { WantedLevel } from './wanted-level.js';

const CAPACITY = 10;
const CHASERS = [0, 1, 1, 2, 2, 3]; // cars by stars
const TOP = [0, 27, 30, 33, 36, 39]; // m/s by stars
const BLOCKS_FROM = 3, BLOCK_PAUSE = 13; // stars, s
const RESPOND = 14; // s the first cars get to find the player
const FIRST = 1.5, NEXT = 1.8, REPLACE = 4; // s until a car comes
const APPEAR = [75, 175], LOST = 240; // m
const SIGHT = 110; // m
const PLAN = 0.45; // s between new routes
const CAUGHT = 7.5, CRAWL = 2.5, ARREST = 2.8; // m, m/s, s
const FINE = 50; // $ a star

const random = (min, max) => min + Math.random() * (max - min);
const contact = {};

// The police: they come when the player causes trouble, chase, block the road and box them in
function createPoliceForce({ scene, edges, traffic, world, explosions, breakables, particles, audio, sounds, flash, cash, onCrash, onRestart }) {
  const wanted = new WantedLevel();
  const routes = new ChaseRoutes(edges);
  const fleet = createPoliceFleet(scene, CAPACITY);
  const siren = createPoliceSiren(audio);
  const showWanted = createWantedMeter(wanted);
  const screen = new ArrestScreen(() => {
    sounds('restart');
    onRestart();
  });
  const starts = edges.filter((e) => e.len > 25 && e.moves.length);
  const vehicles = [...traffic.cars, ...traffic.buses];
  const cars = [];
  const quarry = { x: 0, z: 0, sin: 0, cos: 1, speed: 0, vx: 0, vz: 0 };
  let wait = 0, plan = 0, blockWait = 0, arrest = 0, seen = false, called = 0, before = null;
  explosions.addModel('police', fleet.shell, fleet.spec);

  function commit(crime) {
    if (screen.active) return;
    const first = !wanted.stars;
    if (!wanted.commit(crime)) return;
    sounds('wanted');
    if (!first) return;
    wait = FIRST;
    called = RESPOND;
    flash('Police!', 'police');
  }

  // Whether a ball of radius r gets from a to b, to `short` m from it
  function clearView(ax, ay, az, bx, by, bz, r = 0.1, short = 0) {
    const far = Math.hypot(bx - ax, bz - az), steps = Math.ceil(far / Math.max(1.5, 3 - 2 * r));
    for (let i = 1; i < steps * (1 - short / (far || 1)); i++) {
      const t = i / steps, x = ax + (bx - ax) * t, y = ay + (by - ay) * t, z = az + (bz - az) * t;
      if (world.colliders(x, z, r).some((c) => world.contact(c, x, y, z, r, contact))) return false;
    }
    return true;
  }

  function onScreen(x, y, z, camera) {
    const m = camera.matrixWorld.elements;
    const dx = x - m[12], dz = z - m[14], far = Math.hypot(dx, dz);
    const ahead = -(dx * m[8] + dz * m[10]) / ((Math.hypot(m[8], m[10]) || 1) * (far || 1));
    return ahead > 0.35 && far < 320 && (far < 25 || clearView(m[12], m[13], m[14], x, y + 1.2, z));
  }

  const roomAt = (x, z) => vehicles.every((v) => !v.edge || Math.hypot(v.x - x, v.z - z) > 8) && cars.every((c) => Math.hypot(c.x - x, c.z - z) > 8);

  function add(at, role) {
    const car = new PoliceCar(at, world);
    car.role = role;
    car.sees = car.free = false;
    car.glance = Math.random() * 0.4;
    car.far = Infinity;
    cars.push(car);
    traffic.wrecks.push(car.mark);
    return car;
  }

  function remove(car) {
    const at = cars.indexOf(car);
    if (at >= 0) cars.splice(at, 1);
    const mark = traffic.wrecks.indexOf(car.mark);
    if (mark >= 0) traffic.wrecks.splice(mark, 1);
  }

  // Around the corner or behind the player, facing them
  function call(camera) {
    let best = null, most = -Infinity;
    for (let i = 0; i < 160; i++) {
      const e = starts[Math.floor(Math.random() * starts.length)];
      const far = Math.hypot(e.sx + e.dx * e.len / 2 - quarry.x, e.sz + e.dz * e.len / 2 - quarry.z);
      if (far < APPEAR[1] + 60) pick(e);
    }
    if (!best) starts.forEach(pick);
    if (best) add(best, 'chase');
    return Boolean(best);

    function pick(e) {
      const lane = e.lanes[e.lanes.length - 1], s = random(8, e.len - 8);
      const x = e.sx + e.dx * s + e.rx * lane, z = e.sz + e.dz * s + e.rz * lane;
      const dx = quarry.x - x, dz = quarry.z - z, far = Math.hypot(dx, dz);
      if (far < APPEAR[0] || far > APPEAR[1]) return;
      const towards = (e.dx * dx + e.dz * dz) / far;
      const score = towards - far / 160 + Math.random();
      if (score < most || !roomAt(x, z) || onScreen(x, world.ground(x, z, 0), z, camera)) return;
      [best, most] = [{ x, z, heading: Math.atan2(e.dx, e.dz) }, score];
    }
  }

  // Two cars across the road the player is heading down
  function block(camera) {
    const { sin, cos } = quarry;
    let best = null, most = -Infinity;
    for (const e of starts) {
      const x = e.sx + e.dx * e.len / 2, z = e.sz + e.dz * e.len / 2;
      const dx = x - quarry.x, dz = z - quarry.z, far = Math.hypot(dx, dz);
      if (far < 110 || far > 230) continue;
      const ahead = (dx * sin + dz * cos) / far, along = Math.abs(e.dx * sin + e.dz * cos);
      if (ahead < 0.94 || along < 0.9) continue;
      const score = ahead * 8 - far / 80;
      if (score > most && !onScreen(x, world.ground(x, z, 0), z, camera)) [best, most] = [{ e, x, z }, score];
    }
    if (!best) return false;
    const { e, x, z } = best, middle = routes.nearest(x, z);
    const heading = Math.atan2(e.rx, e.rz);
    const spots = [-2.7, 2.7].map((side, i) => ({ x: middle.x + e.rx * side + e.dx * i * 0.8, z: middle.z + e.rz * side + e.dz * i * 0.8, heading: heading + (i ? 0.28 : -0.28) }));
    if (!spots.every((s) => roomAt(s.x, s.z))) return false;
    for (const spot of spots) add(spot, 'block');
    return true;
  }

  function follow(player, dt) {
    const { x, z } = player.position;
    const jumped = !before || Math.hypot(x - before.x, z - before.z) > 30;
    if (dt > 0) {
      const soft = 1 - Math.exp(-dt * 12);
      quarry.vx = jumped ? 0 : quarry.vx + ((x - before.x) / dt - quarry.vx) * soft;
      quarry.vz = jumped ? 0 : quarry.vz + ((z - before.z) / dt - quarry.vz) * soft;
    }
    before = { x, z };
    quarry.speed = Math.hypot(quarry.vx, quarry.vz);
    quarry.x = x;
    quarry.z = z;
    // The way they move, or the way they look when they stand still
    quarry.sin = quarry.speed > 3 ? quarry.vx / quarry.speed : Math.sin(player.heading);
    quarry.cos = quarry.speed > 3 ? quarry.vz / quarry.speed : Math.cos(player.heading);
  }

  function goalFor(car, chaser) {
    const top = TOP[wanted.stars];
    if (car.far < CLOSE && car.free) return tactic(chaser, car, quarry, top);
    const goal = routes.ahead(car.x, car.z, 7 + Math.abs(car.speed) * 0.65);
    if (goal) return { x: goal.x, z: goal.z, speed: wanted.hiding && car.far < 30 ? 9 : top };
    return { x: quarry.x, z: quarry.z, speed: 14 };
  }

  function drive(dt, player, camera) {
    const near = vehicles.filter((v) => v.edge && Math.abs(v.x - quarry.x) < LOST && Math.abs(v.z - quarry.z) < LOST)
      .map((v) => ({ x: v.x, z: v.z, yaw: v.yaw + v.yawOffset, half: v.half, halfWidth: v.halfWidth }));
    let chaser = 0;
    for (const car of [...cars]) {
      car.far = Math.hypot(car.x - quarry.x, car.z - quarry.z);
      car.glance -= dt;
      if (car.glance <= 0) {
        car.glance = 0.35;
        car.sees = car.far < SIGHT && clearView(car.x, car.y + 1.5, car.z, quarry.x, player.position.y + 1.2, quarry.z);
        // Seeing them through a fence is not enough to drive straight at them
        car.free = car.sees && car.far < CLOSE && clearView(car.x, car.y + 1, car.z, quarry.x, player.position.y + 1, quarry.z, 0.8, 3);
      }
      const others = near.filter((v) => Math.abs(v.x - car.x) < 34 && Math.abs(v.z - car.z) < 34);
      for (const c of cars) if (c !== car && Math.abs(c.x - car.x) < 34 && Math.abs(c.z - car.z) < 34) others.push(c);

      if (!wanted.stars) car.role = 'leave';
      if (car.role === 'block') {
        car.stand(dt);
        car.met ||= car.far < 45;
        if ((car.met && car.far > 60) || car.age > 28) car.role = cars.filter((c) => c.role === 'chase').length < CHASERS[wanted.stars] ? 'chase' : 'leave';
      } else if (car.role === 'leave') {
        const end = routes.away(car.x, car.z, quarry.x, quarry.z);
        car.drive(dt, end ? { x: end.x, z: end.z, speed: 13 } : { x: car.x, z: car.z, speed: 0 }, others);
        if (car.far > 190 || !onScreen(car.x, car.y, car.z, camera)) {
          remove(car);
          continue;
        }
      } else {
        car.drive(dt, goalFor(car, chaser++), others);
        // Too far behind: another one takes over nearer by
        if (car.far > LOST && !wanted.hiding) {
          remove(car);
          continue;
        }
      }
      car.collide(others);
      if (Math.abs(car.speed) > 6) {
        const nose = HALF_LENGTH * Math.sign(car.speed), sin = Math.sin(car.heading), cos = Math.cos(car.heading);
        breakables.hitWithBall(car.x + sin * nose, car.y + 0.7, car.z + cos * nose, 0.8, sin * car.speed, cos * car.speed, false);
      }
      if (player.type !== 'helicopter' && car.far < 14 && Math.abs(car.y - player.position.y) < 1.8) {
        const own = Math.abs(player.speed || 0), hit = car.meet(player);
        if (hit > 1) {
          const { hitX: x, hitZ: z } = car.hull, y = car.y + 0.6;
          if (hit > 2.5) particles.sparks(Math.min(50, Math.round(hit * 4)), { x, y, z, ground: car.y, burst: 5, up: 4 });
          onCrash(car, x, y, z, hit);
          if (hit > 5 && own > 9) commit('ram');
        }
      }
      car.settle(dt);
    }
  }

  function hold(dt, player, free) {
    const near = free && wanted.stars > 0 && player.type !== 'helicopter' && quarry.speed < CRAWL
      && cars.some((car) => car.role !== 'leave' && car.sees && car.far < CAUGHT && Math.abs(car.speed) < 5);
    arrest = near ? arrest + dt / ARREST : Math.max(0, arrest - dt / 1.2);
    if (arrest < 1) return;
    const fine = Math.min(cash.amount, FINE * wanted.stars);
    cash.add(-fine);
    sounds('arrested');
    screen.show(fine);
  }

  // playing: the time counts; free: the player can be arrested
  function update(dt, player, camera, playing, free) {
    follow(player, dt);
    if (playing && !screen.active) {
      wanted.update(dt, seen);
      if (cars.length || wanted.stars) {
        plan -= dt;
        if (plan <= 0) {
          plan = PLAN;
          // They go to where they last saw the player
          if (!wanted.hiding || !routes.goal) routes.aim(quarry.x, quarry.z);
        }
      }
      if (wanted.stars && seen) {
        wait -= dt;
        blockWait -= dt;
        const chasers = cars.filter((car) => car.role === 'chase').length;
        if (wait <= 0 && chasers < CHASERS[wanted.stars] && cars.length < CAPACITY) wait = call(camera) ? NEXT : 0.6;
        if (wanted.stars >= BLOCKS_FROM && blockWait <= 0 && quarry.speed > 8 && cars.length <= CAPACITY - 2) blockWait = block(camera) ? BLOCK_PAUSE : 1;
      }
    }
    if (cars.length) drive(dt, player, camera);
    const watched = cars.some((car) => car.sees && car.role !== 'leave');
    called = watched ? 0 : called - dt;
    seen = watched || called > 0;
    if (playing && !screen.active) hold(dt, player, free);
    showWanted(Math.min(1, arrest));
    const nearest = cars.reduce((least, car) => (car.role === 'leave' ? least : Math.min(least, car.far)), Infinity);
    siren(dt, screen.active || !playing ? Infinity : nearest, wanted.stars);
    fleet.draw(cars);
  }

  function reset() {
    for (const car of [...cars]) remove(car);
    wanted.reset();
    arrest = wait = blockWait = plan = called = 0;
    seen = false;
    before = null;
    routes.goal = null;
  }

  explosions.join((near, x, z, range) => {
    for (const car of cars) {
      if (Math.abs(car.x - x) > range || Math.abs(car.z - z) > range) continue;
      near.push({
        source: car, kind: 'police', x: car.x, y: car.y, z: car.z, yaw: car.heading, paint: [0.9, 0.93, 0.97],
        halfWidth: HALF_WIDTH, halfLength: HALF_LENGTH, height: 1.6,
        gone() {
          remove(car);
          wait = Math.max(wait, REPLACE);
        }
      });
    }
  });

  return {
    update, reset, commit, cars, wanted,
    get over() { return screen.active; },
    get arrest() { return arrest; },
    press: () => screen.press(),
    updateClock: (dt) => screen.update(dt)
  };
}

export { createPoliceForce };
