import { personOf } from './people-types.js';
import { PersonRig } from './pedestrians.js';

const PACE = 2.5; // m/s towards the taxi
const turnTo = (dx, dz) => Math.atan2(dx, dz);

// Someone at the side of the road who waves for a taxi or waits for a pizza. The street's pedestrian system draws them,
// and knocks them over when a car hits them.
class Customer {
  // person: how they look, see people-types.js
  constructor(stop, random = Math.random, person = personOf(Math.floor(random() * 4000))) {
    const female = person.female ?? random() < 0.5;
    this.outfit = person.wear;
    this.seed = random() * 1000;
    this.look = person.look;
    this.rig = new PersonRig({
      scale: (female ? 0.94 : 1) * (0.96 + random() * 0.09), girth: 0.94 + random() * 0.18, hair: female ? 0.3 + random() * 0.65 : random() * 0.35,
      ...person, seed: this.seed, female
    });
    this.stop = stop;
    this.x = stop.x;
    this.z = stop.z;
    this.heading = stop.facing;
    this.speed = 1.3;
    // The way back after a fall
    Object.assign(this, { ax: stop.x, az: stop.z, ux: 1, uz: 0, len: 0, dir: 1, v: 0, fall: null });
    this.shown = this.solid = true;
    this.phase = random() * 6;
    this.arms = [0, 0];
  }

  get hails() { return this.shown && !this.fall; }

  // Walks towards (x, z); true once there
  walkTo(dt, x, z, pace = PACE) {
    const dx = x - this.x, dz = z - this.z, far = Math.hypot(dx, dz), step = Math.min(far, pace * dt);
    if (far < 0.02) return true;
    this.x += dx / far * step;
    this.z += dz / far * step;
    if (far > 0.15) this.heading = turnTo(dx, dz);
    return far - step < 0.05;
  }

  // wave: the right arm swings in the air; hold: both arms up
  update(dt, ground, { wave = false, hold = false } = {}) {
    if (this.fall) return;
    const { rig, arms } = this;
    if (this.carries !== undefined) rig.holds = this.carries ? ['wide', 'wide'] : null;
    this.phase += dt;
    rig.update(dt, this.x, this.z, this.heading, ground, this);
    [hold, wave || hold].forEach((up, i) => {
      arms[i] += ((up ? 1 : 0) - arms[i]) * (1 - Math.exp(-dt * 8));
      if (arms[i] > 0.01) rig.raiseArm(i, arms[i], hold ? -0.25 : Math.sin(this.phase * 9) * 0.5);
    });
  }
}

export { Customer };
