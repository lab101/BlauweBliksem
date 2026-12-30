const GRAVITY = 12.5, UP_MOST = 8.8; // m/s², m/s: a jump of 3 m above the ramp at most
const HOP = 0.24, HARD = 2.6; // share of a landing the springs give back, m/s from which it is felt
const STEEP = 0.36; // the steepest slope that throws a car up; a wall of dirt just stops it
const LOOSE = 2.1; // m/s: slower than this the ground may fall away under the wheels
const KICK = 1.32, KICK_FROM = 2.2; // the springs help a real jump along: share, m/s
const LEAN = 0.62, SMOOTH = 22; // rad, 1/s
const clamp = (v, low, high) => Math.max(low, Math.min(high, v));

// How a car goes over hills: along the ground until it falls away faster than the car does, then through the air.
// Stands in for WheelGround, with the same y, pitch, roll and offset().
class CarFlight {
  // onLand(strength 0..1, jump { long, high, time })
  constructor() {
    Object.assign(this, { active: false, air: false, above: 0, y: 0, pitch: 0, roll: 0, rise: 0, turn: 0, heights: [0, 0, 0, 0], last: 0, jump: null, onLand: null });
  }

  start(stand) {
    Object.assign(this, { active: true, air: false, above: 0, y: stand.y, last: stand.y, pitch: stand.pitch, roll: stand.roll, rise: 0, turn: 0, heights: [...stand.heights], jump: null, px: undefined, pz: undefined });
  }

  // Hands over to the usual way of standing, once there is nothing to fly over
  stop(stand, x, z) {
    this.active = false;
    Object.assign(stand, { y: this.y, pitch: this.pitch, roll: this.roll, heights: [...this.heights], x, z });
  }

  // In short steps, so that a jump goes as far at every frame rate
  update(ground, x, z, yaw, track, base, speed, dt) {
    if (!(dt > 0)) return;
    const steps = Math.ceil(dt * 120 - 0.01), { px = x, pz = z } = this;
    for (let i = 1; i <= steps; i++) this.move(ground, px + (x - px) * i / steps, pz + (z - pz) * i / steps, yaw, track, base, speed, dt / steps);
    this.px = x;
    this.pz = z;
  }

  move(ground, x, z, yaw, track, base, speed, dt) {
    const { heights } = this, sin = Math.sin(yaw), cos = Math.cos(yaw);
    for (let i = 0; i < 4; i++) {
      const side = i % 2 ? track : -track, along = i < 2 ? base : -base;
      heights[i] = ground(x + cos * side + sin * along, z - sin * side + cos * along);
    }
    const [a, b, c, d] = heights, floor = (a + b + c + d) / 4;
    const pitch = clamp(-Math.atan((a + b - c - d) / 4 / base), -LEAN, LEAN), roll = track > 0.2 ? clamp(Math.atan((b + d - a - c) / 4 / track), -LEAN, LEAN) : 0;
    let { rise } = this;
    if (!this.air && rise > KICK_FROM && floor < this.last - 0.001) rise = Math.min(UP_MOST, rise * KICK);
    const fall = rise - GRAVITY * dt, free = this.y + (rise + fall) / 2 * dt, climb = clamp((floor - this.last) / dt, -14, Math.min(UP_MOST, 0.8 + Math.abs(speed) * STEEP));
    this.last = floor;
    if (free > floor + (this.air ? 0 : LOOSE * dt)) {
      if (!this.air) {
        this.air = true;
        this.jump = { x, z, from: this.y, high: 0, time: 0, long: 0 };
        this.turn = clamp(this.turn, -0.9, 0.9);
      }
      this.y = free;
      this.rise = fall;
      const { jump } = this;
      jump.time += dt;
      this.above = this.y - floor;
      jump.high = Math.max(jump.high, this.above);
      jump.long = Math.hypot(x - jump.x, z - jump.z);
      // The nose follows the way it flies
      const way = clamp(-Math.atan2(this.rise, Math.max(6, Math.abs(speed))) * Math.sign(speed || 1), -0.4, 0.4);
      this.turn += ((way - this.pitch) * 7 - this.turn * 3.2) * dt;
      this.pitch += this.turn * dt;
      this.roll *= Math.exp(-dt * 0.8);
      return;
    }
    if (this.air) {
      const hit = climb - this.rise, { jump } = this, strength = clamp((hit - HARD) / 9, 0, 1);
      this.air = false;
      this.above = 0;
      this.jump = null;
      if (hit > HARD || jump.time > 0.35) {
        this.onLand?.(Math.max(0.12, strength), jump);
        if (jump.time > 0.35) this.rise = Math.min(2.6, Math.max(climb, 0) + hit * HOP);
        else this.rise = climb;
      } else this.rise = climb;
      this.y = Math.max(floor, free);
    } else {
      const k = 1 - Math.exp(-dt * SMOOTH);
      this.rise += (climb - this.rise) * k;
      // On its springs it cuts the small bumps
      this.y = floor + (this.y - floor) * Math.exp(-dt * 30);
      if (this.y < floor - 0.12) this.y = floor - 0.12;
    }
    const k = 1 - Math.exp(-dt * 16), before = this.pitch;
    this.pitch += (pitch - this.pitch) * k;
    this.roll += (roll - this.roll) * k;
    this.turn += ((this.pitch - before) / dt - this.turn) * k;
  }

  // How far a wheel hangs above or below the body's own plane; in the air they hang down
  offset(i, track, base) {
    if (this.air) return -0.16;
    return clamp(this.heights[i] - this.y + Math.tan(this.pitch) * (i < 2 ? base : -base) - Math.tan(this.roll) * (i % 2 ? track : -track), -0.3, 0.34);
  }
}

export { CarFlight, GRAVITY };
