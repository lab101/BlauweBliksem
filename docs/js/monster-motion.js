import { AXLE, TYRE } from './monster-body.js';

const SLOW = 60 / 3.6; // m/s: only below 60 km/h
const UP = 0.5, HOLD = 1.15; // rad, s
const FALL = 4.6, BOUNCE = 0.3; // rad/s², share of the speed it keeps on landing

// The monster truck's nose comes up when the nitro kicks in below 60 km/h, and lands with all its weight.
class MonsterMotion {
  // onLand(strength 0..1)
  constructor(body) {
    Object.assign(this, { body, up: 0, rising: 0, left: 0, had: false, flown: 0, onLand: null });
  }

  update(dt, car, nitro) {
    if (nitro && !this.had && Math.abs(car.speed) < SLOW && !this.up) this.left = HOLD;
    this.had = nitro;
    if (!nitro) this.left = 0;
    this.left = Math.max(0, this.left - dt);
    const steps = Math.ceil(dt / 0.008), step = dt / steps;
    for (let i = 0; i < steps && (this.left || this.up); i++) this.turn(step, car);
    this.place();
  }

  turn(step, car) {
    this.rising += (this.left ? (UP - this.up) * 26 - this.rising * 6.5 : -FALL) * step;
    this.up += this.rising * step;
    this.flown = Math.max(this.flown, this.up);
    if (this.up > 0) return;
    const hit = -this.rising;
    this.up = 0;
    this.rising = hit > 0.5 ? hit * BOUNCE : 0;
    if (hit > 0.5 && this.flown > 0.05) {
      const strength = Math.min(1, hit / 2.2);
      car.heaveVel -= 1.5 * strength;
      car.pitchVel += 1.1 * strength;
      this.onLand?.(strength);
    }
    this.flown = 0;
  }

  // Turned about the rear axle; the front wheels go along, the rear ones stay on the road
  place() {
    const sin = Math.sin(this.up), cos = Math.cos(this.up);
    this.body.rotation.x = -this.up;
    this.body.position.y = TYRE - TYRE * cos + AXLE * sin;
    this.body.position.z = -AXLE + TYRE * sin + AXLE * cos;
    this.wheelUp = 2 * AXLE * sin;
    this.wheelBack = 2 * AXLE * (1 - cos);
  }

  rest() {
    this.up = this.rising = this.left = this.flown = 0;
    this.had = false;
    this.place();
  }
}

export { MonsterMotion };
