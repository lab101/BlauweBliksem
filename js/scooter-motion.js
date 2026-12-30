import * as THREE from 'three/webgpu';
import { REAR, WHEEL } from './scooter-model.js';

const WHEELIE = 0.46; // rad the nose comes up
const LEAST = 4; // m/s it takes
const PIVOT = [0, 0.95, 0.37], RAKE = 0.32; // the steering column
const STILL = 1.2; // m/s

const clamp = (v, low, high) => Math.max(low, Math.min(high, v));
const random = (min, max) => min + Math.random() * (max - min);
const soften = (dt, rate) => 1 - Math.exp(-dt * rate);
const column = new THREE.Vector3(0, Math.cos(RAKE), -Math.sin(RAKE));

// How the pizza scooter and its driver move: into the turns, up on the back wheel, with the hands on the handlebar
class ScooterMotion {
  constructor({ body, bars, driver }) {
    Object.assign(this, { body, bars, driver });
    this.up = this.rising = 0; // wheelie
    this.turn = 0; // handlebar
    this.look = this.lookTo = this.nod = 0;
    this.glance = 1;
    this.time = 0;
  }

  // car: { speed, angularVel, steerAngle }
  update(dt, car, nitro) {
    const { body } = this;
    this.time += dt;
    const lean = clamp(-Math.atan(car.speed * car.angularVel / 9.8), -0.6, 0.6);
    body.rotation.z += (lean - body.rotation.z) * soften(dt, 9);
    this.balance(dt, nitro && car.speed > LEAST);

    // At speed the bars hardly turn, so they show a bit more than they do
    this.turn += (0.52 * Math.tanh(car.steerAngle * 3.5 - lean * 0.3) - this.turn) * soften(dt, 14);
    this.bars.quaternion.setFromAxisAngle(column, this.turn);

    this.lookAround(dt, Math.abs(car.speed), lean);
    this.driver.pose({
      bars: this.bars, look: this.look, tip: this.up * 0.85 + this.nod, roll: -body.rotation.z * 0.55, turn: this.turn * 0.22,
      bend: this.up * 0.55 + Math.sin(this.time * 1.7) * 0.012 + (car.braking ? -0.06 : 0)
    });
  }

  // The back wheel stays on the road
  balance(dt, wanted) {
    const steps = Math.ceil(dt / 0.012);
    for (let i = 0; i < steps; i++) {
      const step = dt / steps, sway = wanted ? Math.sin(this.time * 5.2) * 0.025 : 0;
      this.rising += (((wanted ? WHEELIE + sway : 0) - this.up) * (wanted ? 42 : 30) - this.rising * (wanted ? 9.5 : 8)) * step;
      this.up += this.rising * step;
      // The front wheel comes down on the road and bounces a little
      if (this.up < 0) {
        this.up = 0;
        this.rising = Math.abs(this.rising) > 0.4 ? -this.rising * 0.25 : 0;
      }
    }
    const sin = Math.sin(this.up), cos = Math.cos(this.up);
    this.body.rotation.x = -this.up;
    this.body.position.y = WHEEL - WHEEL * cos - REAR * sin;
    this.body.position.z = REAR + WHEEL * sin - REAR * cos;
  }

  lookAround(dt, speed, lean) {
    this.glance -= dt;
    if (this.glance <= 0) {
      const still = speed < STILL;
      this.glance = still ? random(0.7, 2.4) : random(1.5, 5);
      this.lookTo = still ? random(-1.05, 1.05) : Math.random() < 0.35 ? random(-0.5, 0.5) : 0;
      this.nodTo = still ? random(-0.08, 0.16) : 0;
    }
    const corner = speed < STILL ? 0 : clamp(this.turn * 1.15 - lean * 0.5, -0.8, 0.8);
    const to = Math.abs(corner) > 0.2 ? corner : corner + this.lookTo;
    this.look += (clamp(to, -1.1, 1.1) - this.look) * soften(dt, 6);
    this.nod += ((this.nodTo ?? 0) - this.nod) * soften(dt, 5);
  }
}

export { ScooterMotion, PIVOT };
