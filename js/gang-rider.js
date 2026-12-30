const CRUISE = 12, FASTEST = 19; // m/s
const HALF_WIDTH = 0.42, HALF_LENGTH = 1.15;
const CLEAR = 0.16; // m kept beside a vehicle
const SPACING = 3.4; // m between one rider and the next in line
const SIDE = 0.95; // m from the middle to each of the two rows
const PATIENCE = 2; // s of waiting before the others may drive on

const clamp = (v, low, high) => Math.max(low, Math.min(high, v));
const at = {};

// Where rider `i` belongs: the leader in the middle, the others in two staggered rows behind
const slot = (i) => ({ back: i * SPACING, side: i === 0 ? 0 : i % 2 ? SIDE : -SIDE });

// A rider follows the path at its own place, passes vehicles where there is room and brakes where there is none
class GangRider {
  constructor(index) {
    this.join(index);
    this.s = 0;
    this.lateral = this.side;
    this.want = this.side;
    this.speed = CRUISE;
    this.waited = 0;
    this.lean = 0;
    this.roll = 0;
    this.x = this.z = this.heading = 0;
  }

  // Takes place `index` in the group
  join(index) {
    this.index = index;
    Object.assign(this, slot(index));
  }

  // vehicles: { x, z, yaw, half, halfWidth, speed }
  look(path, vehicles, riders, isRoad) {
    const { dx, dz } = path.at(this.s, at);
    const ox = at.x, oz = at.z, reach = 12 + this.speed * 0.9;
    const near = [];
    for (const v of vehicles) {
      const rx = v.x - ox, rz = v.z - oz;
      const along = rx * dx + rz * dz;
      if (along < -v.half - 2 || along > reach + v.half) continue;
      const cos = Math.abs(Math.cos(v.yaw) * dz + Math.sin(v.yaw) * dx), sin = Math.sqrt(Math.max(0, 1 - cos * cos));
      const wide = v.halfWidth * cos + v.half * sin + HALF_WIDTH + CLEAR, long = v.half * cos + v.halfWidth * sin + HALF_LENGTH;
      if (along < -long) continue;
      near.push({ along, across: rz * dx - rx * dz, wide, long, speed: v.speed * (Math.sin(v.yaw) * dx + Math.cos(v.yaw) * dz) });
    }
    for (const r of riders) {
      if (r === this || Math.abs(r.s - this.s) > SPACING * 0.8 || (r.s < this.s)) continue;
      near.push({ along: r.s - this.s, across: r.lateral, wide: HALF_WIDTH * 2, long: HALF_LENGTH * 2, speed: r.speed });
    }

    const free = (side) => near.every((v) => Math.abs(v.across - side) >= v.wide);
    const open = (side) => [2, 8].every((ahead) => {
      path.at(this.s + ahead, at);
      return isRoad(at.x - at.dz * side, at.z + at.dx * side, HALF_WIDTH);
    });
    let best = null, least = Infinity;
    for (let k = -12; k <= 12; k++) {
      const side = this.side + k * 0.35;
      const cost = Math.abs(side - this.side) + Math.abs(side - this.want) * 0.6;
      if (cost < least && free(side) && (k === 0 || open(side))) [best, least] = [side, cost];
    }
    this.want = best ?? this.want;

    // Room ahead at the side it is on now, while it moves over
    let limit = FASTEST;
    for (const v of near) {
      if (Math.abs(v.across - this.lateral) >= v.wide) continue;
      const gap = v.along - v.long;
      if (gap > -0.8) limit = Math.min(limit, Math.max(0, v.speed) + Math.max(0, gap - 0.6) * 1.1);
    }
    return limit;
  }

  // front: the distance the head of the group has come
  ride(dt, front, path, limit) {
    const behind = front - this.back - this.s;
    const goal = Math.min(limit, clamp(CRUISE + behind * 0.6, 0, FASTEST));
    this.speed += clamp(goal - this.speed, -9 * dt, 4 * dt);
    this.waited = this.speed < 0.6 ? this.waited + dt : 0;
    this.s += this.speed * dt;
    const drift = clamp((this.want - this.lateral) * 2.2, -2.6, 2.6) * Math.min(1, this.speed / 4);
    this.lateral += drift * dt;
    path.at(this.s, at);
    this.x = at.x - at.dz * this.lateral;
    this.z = at.z + at.dx * this.lateral;
    const heading = Math.atan2(at.dx, at.dz) - Math.atan2(drift, Math.max(5, this.speed));
    const turned = Math.atan2(Math.sin(heading - this.heading), Math.cos(heading - this.heading));
    this.heading = heading;
    const lean = clamp(turned / Math.max(dt, 1e-4) * this.speed / 9.8, -0.6, 0.6);
    this.lean += (lean - this.lean) * Math.min(1, dt * 6);
    this.roll += this.speed * dt;
  }

  get waits() { return this.waited > PATIENCE; }
}

export { GangRider, HALF_LENGTH, HALF_WIDTH };
