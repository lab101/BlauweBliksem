import { BirdFlight, wrap } from './bird-flight.js';
import { createBirdModel, STAND } from './bird-model.js';
import { BusPerch } from './bus-perch.js';
import { ChaseRoutes } from './chase-routes.js';
import { findPerch } from './roof-perches.js';

const FIRST = [40, 80], VISIT = [45, 70], AWAY = [150, 270]; // s until it comes, stays around, and is gone
const START = [150, 260], LOST = 420, GONE = { far: 260, high: 130 }; // m
const OVER = [12, 20], SIT = [9, 18]; // s above the player, and on a roof
const RIDE = [22, 45], SEES = 95; // s on the roof of a bus, and m from the player to that bus
const HEIGHT = 10; // m above the player
const PERCH = [25, 130]; // m from the player
const TOUCH = 1.3; // s to come down on a roof
const CORNER = { angle: 0.95, seconds: 0.7, speed: 3 }; // rad off the street it found the player in, and for how long: another street

const random = (min, max) => min + Math.random() * (max - min);
const ease = (t) => t * t * (3 - 2 * t);

// The exotic bird: comes over the city, flies above the player for a while, and rests on roofs. When it sees
// a bus it lands on it and rides along
function createExoticBird({ scene, edges, world, buses, sounds }) {
  const { root, pose } = createBirdModel();
  scene.add(root);
  const contact = {};
  const blocked = (x, y, z, r) => world.colliders(x, z, r).some((c) => world.contact(c, x, y, z, r, contact));
  const flight = new BirdFlight(blocked);
  const routes = new ChaseRoutes(edges);
  const look = { beat: 0, flap: 1, fold: 0, glance: 0, tilt: 0, call: 0, time: 0 };
  let state = 'away', left = random(...FIRST), visit = 0, plan = 0, perch = null, from = null, spin = 0, warmup = 3;
  let before = null, vx = 0, vz = 0, calls = 0, turnTo = 0, glances = 0, street = null, off = 0, rode = false;

  function go(next, seconds) {
    state = next;
    left = seconds;
  }

  function follow(dt, { position }) {
    const jumped = !before || Math.hypot(position.x - before.x, position.z - before.z) > 30, soft = 1 - Math.exp(-dt * 6);
    vx = jumped ? 0 : vx + ((position.x - before.x) / dt - vx) * soft;
    vz = jumped ? 0 : vz + ((position.z - before.z) / dt - vz) * soft;
    before = { x: position.x, z: position.z };
  }

  // It keeps to the street where it found the player: once they turn into another one it flies on
  function lose(dt, { heading }) {
    if (street === null || perch?.source) return;
    if (Math.hypot(vx, vz) > CORNER.speed) off = Math.abs(wrap(heading - street)) > CORNER.angle ? off + dt : 0;
    if (off < CORNER.seconds) return;
    visit = 0;
    if (state === 'come' || state === 'over' || state === 'land') go('leave', 20);
  }

  function squawk(far) {
    look.call = 1;
    calls = random(3, 8);
    if (far < 90) sounds('squawk', Math.min(1, 14 / Math.max(10, far)));
  }

  function appear({ position, heading }) {
    const angle = heading + Math.PI + random(-1, 1), far = random(...START);
    const spot = routes.nearest(position.x + Math.sin(angle) * far, position.z + Math.cos(angle) * far) ?? { x: position.x + Math.sin(angle) * far, z: position.z + Math.cos(angle) * far };
    flight.place(spot.x, position.y + 26, spot.z, Math.atan2(position.x - spot.x, position.z - spot.z));
    while (blocked(flight.x, flight.y, flight.z, 3) && flight.y < position.y + 400) flight.y += 8;
    visit = random(...VISIT);
    perch = null;
    rode = false;
    street = null;
    off = 0;
    go('come', 40);
  }

  // Where it wants to be around the player
  function above(dt, player) {
    const { x, y, z } = player.position, speed = Math.hypot(vx, vz);
    spin += dt;
    if (speed < 5) {
      const angle = spin * 0.75;
      return { x: x + Math.sin(angle) * 11, y: y + HEIGHT, z: z + Math.cos(angle) * 11, vx: Math.cos(angle) * 8, vz: -Math.sin(angle) * 8, speed: 20 };
    }
    const sin = vx / speed, cos = vz / speed, ahead = 9 + Math.sin(spin * 0.55) * 7 + speed * 0.12, side = Math.sin(spin * 0.9) * 5;
    return { x: x + sin * ahead + cos * side, y: y + HEIGHT + Math.sin(spin * 1.3) * 1.5, z: z + cos * ahead - sin * side, vx, vz, speed: speed + 16 };
  }

  function comeCloser(dt, player, far) {
    const { x, y, z } = player.position, speed = Math.max(24, Math.hypot(vx, vz) + 14);
    plan -= dt;
    if (plan <= 0) {
      plan = 0.8;
      routes.aim(x, z);
    }
    const way = far > 60 ? routes.ahead(flight.x, flight.z, 26) : null;
    return way ? { x: way.x, y: y + 17, z: way.z, speed } : { x, y: y + HEIGHT + 3, z, vx, vz, speed };
  }

  function leave(player) {
    const { x, z } = player.position, dx = flight.x - x, dz = flight.z - z, far = Math.hypot(dx, dz) || 1;
    return { x: flight.x + dx / far * 60, y: flight.y + 12, z: flight.z + dz / far * 60, speed: 30 };
  }

  function rest(far) {
    perch = findPerch(world, edges, before.x + vx * 3, before.z + vz * 3, ...PERCH);
    return Boolean(perch) && far < LOST;
  }

  function sit(dt, player) {
    Object.assign(flight, { x: perch.x, y: perch.y + STAND, z: perch.z, vx: 0, vy: 0, vz: 0 });
    if (perch.source) flight.heading = perch.heading;
    // Looks around, and at the player when they come by
    glances -= dt;
    if (glances <= 0) {
      glances = random(0.5, 1.8);
      const to = wrap(Math.atan2(player.position.x - flight.x, player.position.z - flight.z) - flight.heading);
      turnTo = Math.random() < 0.5 && Math.abs(to) < 1.3 ? to : random(-1.2, 1.2);
      look.tilt = random(-0.25, 0.25);
    }
  }

  function fly(dt, player) {
    const far = Math.hypot(flight.x - player.position.x, flight.z - player.position.z);
    if (far > LOST) {
      go('away', random(...AWAY));
      return;
    }
    // The bus crashed or is gone
    if (perch?.source && ['land', 'touch', 'sit'].includes(state) && !perch.follow(dt)) {
      flight.vy = 7;
      perch = null;
      squawk(far);
      go('come', 30);
    }
    if (state === 'come') {
      if (far < 22) {
        go('over', random(...OVER));
        street ??= player.heading;
        squawk(far);
      } else if (left <= 0) go('leave', 20);
      flight.update(dt, comeCloser(dt, player, far));
    } else if (state === 'over') {
      flight.update(dt, above(dt, player));
      if (!rode && (perch = BusPerch.near(buses, player, SEES))) {
        rode = true;
        go('land', 25);
      } else if (far > 90) go('come', 25);
      else if (left <= 0 || visit <= 0) go(visit > 0 && rest(far) ? 'land' : 'leave', 20);
    } else if (state === 'land') {
      const rides = Boolean(perch.source), out = rides ? -2 : 5, x = perch.x + Math.sin(perch.heading) * out, z = perch.z + Math.cos(perch.heading) * out;
      flight.update(dt, rides ? { x, y: perch.y + 5, z, vx: perch.vx, vz: perch.vz, speed: Math.hypot(perch.vx, perch.vz) + 18 } : { x, y: perch.y + 6, z, speed: 22 });
      if (Math.hypot(flight.x - x, flight.z - z) < 5 && flight.y > perch.y + 3.5) {
        from = { x: flight.x - perch.x, y: flight.y - perch.y - STAND, z: flight.z - perch.z, heading: flight.heading, turn: wrap(perch.heading - flight.heading) };
        go('touch', TOUCH);
      } else if (left <= 0) go('leave', 20);
    } else if (state === 'touch') {
      const t = ease(1 - Math.max(0, left) / TOUCH);
      flight.x = perch.x + from.x * (1 - t);
      flight.y = perch.y + STAND + from.y * (1 - t);
      flight.z = perch.z + from.z * (1 - t);
      flight.heading = perch.heading - from.turn * (1 - t);
      flight.lean(dt, 0, -0.5 * Math.sin(t * Math.PI));
      if (left <= 0) {
        go('sit', random(...(perch.source ? RIDE : SIT)));
        if (perch.source) visit = Math.max(visit, left + 12);
      }
    } else if (state === 'sit') {
      sit(dt, player);
      flight.lean(dt, 0, 0);
      if (left <= 0 || visit <= 0 || far > 200) {
        flight.vy = 6;
        flight.vx = Math.sin(flight.heading) * 5 + (perch.vx ?? 0);
        flight.vz = Math.cos(flight.heading) * 5 + (perch.vz ?? 0);
        squawk(far);
        perch = null;
        go(far < 200 && visit > 8 ? 'come' : 'leave', 30);
      }
    } else {
      flight.update(dt, leave(player));
      if (far > GONE.far || flight.y > player.position.y + GONE.high) go('away', random(...AWAY));
    }
  }

  function draw(dt) {
    const sits = state === 'sit', soft = 1 - Math.exp(-dt * 7);
    const slow = state === 'touch', speed = Math.hypot(flight.vx, flight.vz);
    // Glides now and then when it is fast enough and does not climb
    const glides = !slow && speed > 13 && flight.vy < 2 && Math.sin(look.time * 0.8) > 0.35;
    look.time += dt;
    look.beat += dt * (slow ? 15 : 8.5 + Math.max(0, flight.vy) * 0.5);
    look.flap += ((sits ? 0 : glides ? 0.12 : 1) - look.flap) * soft;
    look.fold += ((sits ? 1 : 0) - look.fold) * soft;
    look.glance += ((sits ? turnTo : 0) - look.glance) * soft;
    if (!sits) look.tilt *= 1 - soft;
    look.call = Math.max(0, look.call - dt * 2.2);
    root.position.set(flight.x, flight.y, flight.z);
    root.rotation.set(flight.pitch, flight.heading, flight.bank);
    pose(look);
  }

  function update(dt, player, playing) {
    if (warmup > 0) warmup--;
    if (dt <= 0) return;
    follow(dt, player);
    if (playing) {
      left -= dt;
      visit -= dt;
    }
    if (state === 'away') {
      if (left <= 0 && playing) appear(player);
    } else {
      lose(dt, player);
      fly(dt, player);
      calls -= dt;
      if (calls <= 0) squawk(Math.hypot(flight.x - player.position.x, flight.z - player.position.z));
      draw(dt);
    }
    root.visible = state !== 'away' || warmup > 0;
  }

  function reset() {
    go('away', random(...FIRST));
    before = perch = null;
  }

  return { root, flight, update, reset, get state() { return state; }, get perch() { return perch; }, come: () => { left = 0; } };
}

export { createExoticBird };
