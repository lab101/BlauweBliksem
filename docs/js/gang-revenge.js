import { Customer } from './customer.js';
import { LOOKS } from './gang-looks.js';

const FASTER = 11, SLOWEST = 17; // m/s more than the player, and at least
const NEAR = 13, CAUGHT = 3; // m from the car, and how many there stop it
const LATEST = 14; // s: by then they have it anyway
const LOST = 110, RETURN = 38; // m behind the player: a rider who lost them turns up again nearby
const STOPPING = 16; // m/s²
const GATHER = 6, TRASH = 6.5, CHEER = 1.4; // s
const STEP = 2.5; // m between two points of the player's trail
const BLOW = 0.55; // s between two blows of one of them
const turnTo = (from, to) => Math.atan2(Math.sin(to - from), Math.cos(to - from));

const personLike = (look) => ({
  female: false, scale: 1.02, girth: look.build * 1.1, hair: look.hair === 'none' ? 0.05 : 0.6,
  look: { top: look.arms === 'long' ? 1 : 2, bottom: 1, topHex: look.vest, accentHex: look.shirt, legsHex: look.legs, skinHex: look.skin, hairHex: look.hairs, beard: look.beard === 'none' ? 0 : 2, bald: false, sneaker: false, glasses: 1 },
  wear: look.head === 'bandana' ? ['beanie'] : look.head === 'bare' ? [] : ['cap']
});

// Who runs over a member of the gang has the rest after them. They catch the car, get off and trash it.
// dents: of car-dents.js. onAngry(), onBlow(x, y, z, glass), onEnd()
class GangRevenge {
  constructor({ dents, particles, guests, groundAt, onAngry, onBlow, onEnd }) {
    Object.assign(this, { dents, particles, guests, groundAt, onAngry, onBlow, onEnd, phase: null, time: 0, trail: [], crew: [] });
  }

  get active() { return this.phase !== null; }
  get holds() { return this.phase !== null && this.phase !== 'chase'; }

  start(riders, player) {
    if (this.active || !riders.length || player.type !== 'car') return;
    this.phase = 'chase';
    this.time = 0;
    this.trail = [{ x: player.position.x, z: player.position.z }];
    for (const rider of riders) Object.assign(rider, { step: 0, off: false, lateral: 0 });
    this.onAngry();
  }

  reset() {
    for (const { body } of this.crew) {
      const i = this.guests.indexOf(body);
      if (i >= 0) this.guests.splice(i, 1);
    }
    this.crew = [];
    this.phase = null;
    this.dents.repair();
  }

  // Place i of n round the car, m from its sides
  around(car, i, n, space) {
    const a = (i + 0.5) / n * Math.PI * 2, along = Math.cos(a) * ((car.halfLength ?? 2.2) + space), out = Math.sin(a) * ((car.halfWidth ?? 0.9) + space);
    const sin = Math.sin(car.heading), cos = Math.cos(car.heading);
    return { x: car.position.x + sin * along - cos * out, z: car.position.z + cos * along + sin * out };
  }

  drive(dt, rider, x, z, pace) {
    const dx = x - rider.x, dz = z - rider.z, far = Math.hypot(dx, dz), turned = turnTo(rider.heading, Math.atan2(dx, dz));
    rider.speed += Math.max(-26 * dt, Math.min(13 * dt, pace - rider.speed));
    const turn = Math.max(-5 * dt, Math.min(5 * dt, turned)), step = Math.min(far, rider.speed * dt);
    if (far > 0.4) rider.heading += turn;
    rider.x += dx / (far || 1) * step;
    rider.z += dz / (far || 1) * step;
    rider.y = this.groundAt(rider.x, rider.z, rider.y);
    rider.roll += step;
    rider.lean += (Math.max(-0.5, Math.min(0.5, turn / dt * rider.speed / 25)) - rider.lean) * Math.min(1, dt * 6);
    return far - step;
  }

  chase(dt, riders, car) {
    const { trail } = this, { x, z } = car.position, last = trail[trail.length - 1];
    if (Math.hypot(x - last.x, z - last.z) > STEP) trail.push({ x, z });
    const pace = Math.max(SLOWEST, Math.abs(car.speed) + FASTER);
    let near = 0;
    riders.forEach((rider, i) => {
      const far = Math.hypot(rider.x - x, rider.z - z);
      if (far > LOST) {
        rider.step = Math.max(0, trail.length - 1 - Math.round(RETURN / STEP) - i);
        Object.assign(rider, { x: trail[rider.step].x, z: trail[rider.step].z, y: car.position.y, speed: pace });
      }
      if (far < NEAR) {
        const at = this.around(car, i, riders.length, 2.6);
        this.drive(dt, rider, at.x, at.z, Math.abs(car.speed) + 7);
        near++;
      } else {
        while (rider.step < trail.length - 1 && Math.hypot(trail[rider.step].x - rider.x, trail[rider.step].z - rider.z) < 4) rider.step++;
        const at = trail[rider.step], side = (i % 3 - 1) * 1.3;
        this.drive(dt, rider, at.x + Math.cos(rider.heading) * side, at.z - Math.sin(rider.heading) * side, pace);
      }
    });
    if (near >= Math.min(CAUGHT, riders.length) || this.time > LATEST) this.next('gather');
  }

  next(phase) {
    this.phase = phase;
    this.time = 0;
  }

  getOff(rider, i, n, car) {
    const side = rider.heading + Math.PI / 2, body = new Customer({ x: rider.x + Math.sin(side) * 0.6, z: rider.z + Math.cos(side) * 0.6, facing: rider.heading }, Math.random, personLike(LOOKS[rider.kind]));
    rider.off = true;
    rider.speed = 0;
    rider.lean = 0.2;
    this.guests.push(body);
    this.crew.push({ body, spot: this.around(car, i, n, 0.62), beat: Math.random() * BLOW, there: false });
  }

  gather(dt, riders, car) {
    riders.forEach((rider, i) => {
      if (rider.off) return;
      const at = this.around(car, i, riders.length, 3), far = Math.hypot(at.x - rider.x, at.z - rider.z);
      if (this.drive(dt, rider, at.x, at.z, Math.max(2.5, Math.min(24, far * 2.6))) < 0.3 || this.time > GATHER - 2) this.getOff(rider, i, riders.length, car);
    });
    if (this.time > GATHER || (this.crew.length === riders.length && this.crew.every((one) => one.there))) this.next('trash');
  }

  blow(one, car) {
    const { body } = one, high = Math.random() < 0.45, y = car.position.y + (high ? 1.12 : 0.55 + Math.random() * 0.25);
    const hit = this.dents.strike(car.model.body, body.x, y, body.z, car.position);
    if (!hit) return;
    const { x, z } = hit.point, vx = Math.sin(body.heading) * -1.5, vz = Math.cos(body.heading) * -1.5;
    if (high) {
      this.dents.crack(hit);
      this.particles.chunks(14, { x, y: hit.point.y, z, ground: car.position.y, vx, vz, burst: 2.5, up: 1.6, size: [0.02, 0.07], shape: [1, 0.2, 1], colors: [0xdfeef0, 0xb8d4d8, 0xffffff] });
    } else {
      this.dents.dent(car.model.body, hit.point, hit.point.clone().set(Math.sin(body.heading), -0.15, Math.cos(body.heading)));
      this.particles.sparks(9, { x, y: hit.point.y, z, ground: car.position.y, vx, vz, burst: 2.5, up: 2 });
    }
    this.onBlow(x, hit.point.y, z, high);
  }

  // Walks to the car and swings both fists at it
  act(dt, one, car) {
    const { body, spot } = one;
    if (body.fall) return;
    one.there = Math.hypot(body.x - spot.x, body.z - spot.z) < 0.08 || body.walkTo(dt, spot.x, spot.z, 3.4);
    if (one.there) body.heading += turnTo(body.heading, Math.atan2(car.position.x - body.x, car.position.z - body.z)) * Math.min(1, dt * 9);
    body.ax = body.x;
    body.az = body.z;
    const cheers = this.phase === 'cheer' || this.phase === 'done';
    body.update(dt, (owner, x, z) => this.groundAt(x, z, car.position.y), { hold: cheers });
    if (cheers || !one.there || this.phase !== 'trash') return;
    const before = one.beat;
    one.beat = (one.beat + dt) % BLOW;
    if (one.beat < before) this.blow(one, car);
    const down = (one.beat / BLOW) ** 3, up = one.beat < 0.12 ? 1 - one.beat / 0.12 : 0, swing = 1 - Math.max(up, down);
    for (const [i, side] of [[0, 0.1], [1, -0.1]]) body.rig.reach(i, side, 0.95 + swing * 0.85, 0.5 - swing * 0.3);
  }

  update(dt, riders, car) {
    this.time += dt;
    if (this.phase === 'chase') {
      if (car.type !== 'car') return this.reset(); // got away through the air
      return this.chase(dt, riders, car);
    }
    car.speed -= Math.sign(car.speed) * Math.min(Math.abs(car.speed), STOPPING * dt);
    if (this.phase === 'gather') this.gather(dt, riders, car);
    for (const one of this.crew) this.act(dt, one, car);
    const wrecked = this.phase === 'trash' ? this.time / TRASH : this.phase === 'gather' ? 0 : 1;
    if (Math.random() < wrecked * dt * 14) {
      const front = (car.halfLength ?? 2.2) * 0.65, { x, y, z } = car.position;
      this.particles.dust(1, { x: x + Math.sin(car.heading) * front, y: y + 0.9, z: z + Math.cos(car.heading) * front, spread: 0.4, burst: 0.4, vy: 1.4, size: [0.5, 1], grow: 1.4, alpha: 0.4, life: [1.6, 3], color: 0x3a3836, end: 0x77736e });
    }
    if (this.phase === 'trash' && this.time > TRASH) this.next('cheer');
    if (this.phase === 'cheer' && this.time > CHEER) {
      this.next('done');
      this.onEnd();
    }
  }
}

export { GangRevenge };
