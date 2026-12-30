const TURNS = [0, 0.35, -0.35, 0.8, -0.8, 1.4, -1.4];
const PUSH = 26, CLIMB = 13; // m/s², m/s
const TIGHT = 9; // m of free air ahead below which it climbs
const BODY = 2.6; // m kept free around it

const clamp = (v, low, high) => Math.max(low, Math.min(high, v));
const wrap = (angle) => Math.atan2(Math.sin(angle), Math.cos(angle));

// A bird in the air: flies to a point, round the buildings or over them, and leans into its turns
class BirdFlight {
  constructor(blocked) {
    this.blocked = blocked; // (x, y, z, r) => boolean
    this.place(0, 0, 0, 0);
  }

  place(x, y, z, heading) {
    Object.assign(this, { x, y, z, heading, vx: 0, vy: 0, vz: 0, bank: 0, pitch: 0, look: 0, turn: 0, lift: false });
  }

  // The turn away from the wanted course with room for the wings; `lift` when it has to go over
  feel(course, speed) {
    this.turn = 0;
    this.lift = false;
    let most = -1;
    const reach = clamp(speed * 1.1, 10, 34);
    for (const turn of TURNS) {
      const sin = Math.sin(course + turn), cos = Math.cos(course + turn);
      let free = reach;
      for (let d = 4; d <= reach; d += 5) {
        if (!this.blocked(this.x + sin * d, this.y, this.z + cos * d, BODY)) continue;
        free = d;
        break;
      }
      const score = free - Math.abs(turn) * 5;
      if (score > most) [most, this.turn, this.lift] = [score, turn, free < Math.min(reach, TIGHT)];
      if (!turn && free === reach) break;
    }
  }

  // goal: { x, y, z, vx, vz, speed }: velocity of the place it flies to, and its fastest
  update(dt, { x, y, z, vx = 0, vz = 0, speed }) {
    const dx = x - this.x, dz = z - this.z;
    let wx = vx + dx * 1.1, wz = vz + dz * 1.1;
    const pace = Math.hypot(wx, wz), fast = Math.min(speed, pace);
    this.look -= dt;
    const course = Math.atan2(wx, wz);
    if (this.look <= 0) {
      this.look = 0.12;
      this.feel(course, fast);
    }
    wx = Math.sin(course + this.turn) * fast;
    wz = Math.cos(course + this.turn) * fast;
    const change = Math.hypot(wx - this.vx, wz - this.vz), share = change ? Math.min(1, PUSH * dt / change) : 0;
    this.vx += (wx - this.vx) * share;
    this.vz += (wz - this.vz) * share;
    const rise = this.lift ? CLIMB : clamp((y - this.y) * 1.2, -8, CLIMB);
    this.vy += (rise - this.vy) * (1 - Math.exp(-dt * 3.5));
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    this.z += this.vz * dt;
    const own = Math.hypot(this.vx, this.vz);
    const bend = own > 1 ? wrap(Math.atan2(this.vx, this.vz) - this.heading) * (1 - Math.exp(-dt * 5)) : 0;
    this.heading += bend;
    this.lean(dt, clamp(-bend / Math.max(dt, 0.001) * 0.35, -0.75, 0.75), clamp(-this.vy * 0.035, -0.5, 0.35));
  }

  lean(dt, bank, pitch) {
    const soft = 1 - Math.exp(-dt * 5);
    this.bank += (bank - this.bank) * soft;
    this.pitch += (pitch - this.pitch) * soft;
  }
}

export { BirdFlight, wrap };
