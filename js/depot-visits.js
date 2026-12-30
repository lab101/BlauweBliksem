import { FRONT, GATE, depots } from './depot-layout.js';

const NEAR = 230, GONE = 270, ROUND = 8, UNSEEN = 190; // m: how near the player must be, how tightly a truck turns, from where one may appear
const PACE = 4.2, PULL = 1.6, NEARLY = 6; // m/s, m/s², m/s on the last block
const between = (a, b) => a + Math.random() * (b - a);

// The way of a front axle past the kerb, along straight pieces and one bend. [x, z] in the frame of the depot
function way(gate, lane) {
  const bend = Math.PI / 2 * ROUND, turnZ = lane - ROUND;
  if (gate === 'in') {
    const x = GATE.in, start = x + ROUND + 12;
    return { long: 12 + bend + (turnZ + 25.8), at(u) {
      if (u < 12) return [start - u, lane];
      if (u < 12 + bend) { const a = (u - 12) / ROUND; return [x + ROUND - Math.sin(a) * ROUND, turnZ + Math.cos(a) * ROUND]; }
      return [x, turnZ - (u - 12 - bend)];
    }, from: (px) => start - px };
  }
  const x = GATE.out, first = turnZ + 25.8;
  return { long: first + bend + 3.5, bent: first + bend, kerb: first - Math.max(0, turnZ + 3.2), at(u) {
    if (u < first) return [x, u - 25.8];
    if (u < first + bend) { const a = (u - first) / ROUND; return [x - ROUND + Math.cos(a) * ROUND, turnZ + Math.sin(a) * ROUND]; }
    return [x - ROUND - (u - first - bend), lane];
  } };
}

// A truck that is off its lane: its front axle follows the way, its tail comes after
class YardTrip {
  constructor(visit, v, gate, u) {
    Object.assign(this, { visit, v, gate, u, path: visit.ways[gate], held: 0, s: null });
    const { d } = visit, sin = Math.sin(v.yaw), cos = Math.cos(v.yaw), [fx, fz] = d.toLocal(v.x + sin * v.axle, v.z + cos * v.axle), [ax, az] = this.path.at(u);
    this.aside = [fx - ax, fz - az];
    this.tail = d.toLocal(v.x - sin * v.axle, v.z - cos * v.axle);
  }

  update(v, dt) {
    const { visit, path } = this, left = path.long - this.u;
    let most = Math.min(PACE + (this.gate === 'out' && this.u > path.bent ? 4 : 0), this.gate === 'in' ? Math.sqrt(Math.max(0, 2 * PULL * left)) : 20);
    if (visit.holds(this)) most = 0;
    const before = v.speed;
    v.speed = most > v.speed ? Math.min(most, v.speed + PULL * dt) : Math.max(most, v.speed - 4.5 * dt);
    v.acc = dt > 0 ? (v.speed - before) / dt : 0;
    this.u = Math.min(path.long, this.u + v.speed * dt);
    const { d } = visit, fade = Math.exp(-v.speed * dt / 4), at = path.at(this.u), long = 2 * v.axle;
    this.aside[0] *= fade;
    this.aside[1] *= fade;
    const fx = at[0] + this.aside[0], fz = at[1] + this.aside[1], dx = fx - this.tail[0], dz = fz - this.tail[1], away = Math.hypot(dx, dz) || 1;
    this.tail = [fx - dx / away * long, fz - dz / away * long];
    const [wx, wz] = d.toWorld(fx, fz), [tx, tz] = d.toWorld(...this.tail), yaw = Math.atan2(wx - tx, wz - tz), ahead = path.at(Math.min(path.long, this.u + 0.5));
    let steer = Math.atan2(ahead[0] - at[0], ahead[1] - at[1]) - Math.atan2(dx, dz);
    steer -= Math.round(steer / (Math.PI * 2)) * Math.PI * 2;
    v.delta += (Math.max(-0.7, Math.min(0.7, steer)) - v.delta) * Math.min(1, dt * 6);
    let turned = yaw - v.yaw;
    turned -= Math.round(turned / (Math.PI * 2)) * Math.PI * 2;
    v.yawRate = dt > 0 ? turned / dt : 0;
    v.yaw = yaw;
    v.x = (wx + tx) / 2;
    v.z = (wz + tz) / 2;
    v.tx = Math.sin(yaw);
    v.tz = Math.cos(yaw);
    v.vx = v.vz = v.yawOffset = v.yawVel = v.nose = v.dl = v.dlv = v.wait = 0;
    v.pAhead = v.gap = Infinity;
    this.blink = this.gate === 'in' ? (this.u < 26 ? 1 : 0) : 1;
    visit.moved(this);
  }
}

// One depot and the truck that comes and goes
class Visit {
  constructor(d, n, edges, traffic, models, inWay) {
    Object.assign(this, { d, n, traffic, models, inWay, v: null, phase: 'rest', left: between(1, 5), age: 0 });
    const [ex, ez] = [0, d.side];
    let best = 40;
    for (const e of edges) {
      if (e.dx * ex + e.dz * ez < 0.98) continue;
      const s = (d.x - e.sx) * e.dx + (d.z - e.sz) * e.dz, lane = e.lanes.length - 1, [, z] = d.toLocal(e.sx + e.dx * s + e.rx * e.lanes[lane], e.sz + e.dz * s + e.rz * e.lanes[lane]);
      if (z < 0 || z > best || s < 24 || e.len - s < 21) continue;
      best = z;
      Object.assign(this, { e, lane, zero: s });
    }
    if (!this.e) return;
    this.ways = { in: way('in', best), out: way('out', best) };
    // The blocks before it, straight on in the same lane
    this.route = [];
    for (let to = this.e, at = this.lane, k = 0; to && k < 4; k++) {
      let found = null;
      for (const e of edges) for (const move of e.moves) {
        const lane = move.to === to && move.turn === 'S' ? e.lanes.findIndex((_, i) => move.out[i] === at) : -1;
        if (lane >= 0) found = { e, move, lane };
      }
      if (found) this.route.push(found);
      to = found?.e;
      at = found?.lane;
    }
  }

  // The place on the lane next to x in front of the depot
  along(x) { return this.zero - x; }

  pick(player) {
    return this.traffic.cars.find((v) => v.bodyType === this.d.firm && v.edge && !v.yard && !v.delivery && !v.conn && Math.hypot(v.x - player.x, v.z - player.z) > 40 && !this.traffic.nearView(v.x, v.z, 10, UNSEEN));
  }

  // Somewhere up the road where nobody looks
  arrive(v, player) {
    for (const { e, move, lane } of this.route) for (let s = 8; s <= e.len - 16; s += 6) {
      const x = e.sx + e.dx * s + e.rx * e.lanes[lane], z = e.sz + e.dz * s + e.rz * e.lanes[lane];
      if (Math.hypot(x - player.x, z - player.z) < 30 || this.traffic.nearView(x, z, 10, UNSEEN) || !this.traffic.laneClear(e.occ[lane], s, v.half + 5)) continue;
      this.traffic.place(v, e, lane, s);
      const stop = this.along(GATE.in + ROUND + v.axle) + 3.4, there = this.e;
      this.pace = v.v0;
      Object.assign(v, { move, v0: NEARLY, speed: 3, delivery: { edge: there, get s() { return v.edge === there ? stop : v.s + 200; }, aside: 0, turns: true, visit: this } });
      return true;
    }
    return false;
  }

  hidden(player) {
    const [x, z] = this.d.toLocal(player.x, player.z);
    return this.models.opened(this.n, 1) === 0 && this.models.opened(this.n, 0) === 0 && !(Math.abs(x) < 17 && z < FRONT + 1 && z > -30);
  }

  // Behind the closed gate, nose to the street
  waitInside(v) {
    const [x, z] = this.d.toWorld(GATE.out, FRONT - 2 - v.axle - 1.6), { d } = this;
    if (v.edge !== this.e || v.conn) this.traffic.place(v, this.e, this.lane, this.along(0));
    Object.assign(v, { x, z, prevX: x, prevZ: z, yaw: d.turn, speed: 0, acc: 0, delta: 0, conn: null, delivery: null });
    const [, front] = d.toLocal(x, z);
    v.yard = new YardTrip(this, v, 'out', front + v.axle + 25.8);
    this.begin('open', v);
  }

  begin(phase, v, left = 0) { Object.assign(this, { phase, v, left, age: 0 }); }

  end(gone = false) {
    const { v } = this;
    if (v && v.yard?.visit === this) {
      v.yard = null;
      if (gone) v.edge = null;
    }
    if (v && v.delivery?.visit === this) v.delivery = null;
    if (v && this.pace) v.v0 = this.pace;
    this.pace = 0;
    this.begin('rest', null, between(7, 18));
  }

  update(dt, player) {
    if (!this.e) return;
    const away = Math.hypot(player.x - this.d.x, player.z - this.d.z), { v } = this;
    this.age += dt;
    if (away > GONE && this.phase !== 'rest') return this.end(true);
    if (v && (!v.edge || (this.phase === 'come' ? v.delivery?.visit !== this : v.yard?.visit !== this))) return this.end();
    if (this.phase === 'rest') {
      if (away > NEAR || (this.left -= dt) > 0) return;
      this.left = 1;
      const next = this.pick(player);
      if (!next) return;
      if (Math.random() < 0.6 && this.arrive(next, player)) {
        this.begin('come', next);
      } else if (this.hidden(player)) this.waitInside(next);
    } else if (this.phase === 'come') {
      const block = this.route.find(({ e }) => e === v.edge);
      if ((v.edge !== this.e && !block) || this.age > 120) return this.end();
      if (block && !v.conn && !v.commit) v.move = block.move;
      if (v.edge !== this.e || v.conn) return;
      this.models.ask(this.n, 0);
      if (v.s < this.along(GATE.in + ROUND + v.axle) - 0.6) return;
      const [x] = this.d.toLocal(v.x + Math.sin(v.yaw) * v.axle, v.z + Math.cos(v.yaw) * v.axle);
      v.delivery = null;
      v.yard = new YardTrip(this, v, 'in', this.ways.in.from(x));
      this.begin('enter', v);
    } else if (this.phase === 'enter') {
      this.models.ask(this.n, 0);
      if (v.yard.u > this.ways.in.long - 0.3) this.begin('inside', v, between(6, 14));
    } else if (this.phase === 'inside') {
      if ((this.left -= dt) < 0 && this.hidden(player)) this.waitInside(v);
    } else {
      const { yard } = v;
      if (yard.u < 24) this.models.ask(this.n, 1);
    }
  }

  // A closed gate, the player, somebody on the sidewalk or traffic in the way
  holds(trip) {
    const { v } = trip, { path, u, gate } = trip, [x, z] = path.at(u), nose = v.half - v.axle;
    if (this.phase === 'inside') return true;
    if (gate === 'in' && z < 0 && z - nose < FRONT + 2.5 && z - nose > FRONT - 0.5 && this.models.opened(this.n, 0) < 0.8) return true;
    if (gate === 'out' && z + nose < FRONT + 0.4 && this.models.opened(this.n, 1) < 0.9) return true;
    if (gate === 'out' && trip.s === null && u > path.kerb - 0.4 - nose) {
      const s = this.along(x - ROUND);
      if (!this.traffic.laneClear(this.e.occ[this.lane], s, v.half + 3)) return true;
      trip.s = s;
    }
    if (this.inWay(v, nose)) return (trip.held += 1 / 60) < 7 || Math.random() < 0.5;
    trip.held = 0;
    return false;
  }

  // Which part of the lane it still takes up, and back into the traffic at the end
  moved(trip) {
    const { v, gate, u, path } = trip, [tx, tz] = trip.tail;
    if (gate === 'in') trip.s = tz > -1 ? this.along(tx - v.axle * 0.5) : null;
    else if (trip.s !== null) trip.s = Math.max(trip.s, this.along((path.at(u)[0] + tx) / 2));
    if (gate !== 'out' || u < path.long - 0.05) return;
    const { x, z, yaw, speed, delta } = v, [lx] = this.d.toLocal(x, z);
    this.traffic.place(v, this.e, this.lane, this.along(lx));
    Object.assign(v, { yaw, speed, delta, dl: (z - v.z) * v.tx - (x - v.x) * v.tz, x, z });
    this.end();
  }
}

function createDepotVisits({ traffic, models }) {
  const { player, peds } = traffic;
  const inWay = (v, nose) => {
    const reach = v.axle + nose, at = (p, more) => {
      const dx = p.x - v.x, dz = p.z - v.z;
      if (Math.abs(dx) > 14 || Math.abs(dz) > 14) return false;
      const along = dx * v.tx + dz * v.tz, side = Math.abs(dx * v.tz - dz * v.tx);
      return along > reach - 0.5 && along < reach + 3 + more && side < v.halfWidth + 0.4 + more;
    };
    return (player.active && at(player, 1.6)) || peds.some((p) => at(p, 0));
  };
  const visits = depots.map((d, n) => new Visit(d, n, traffic.network.edges, traffic, models, inWay));
  return { visits, update: (dt) => { for (const visit of visits) visit.update(dt, player); } };
}

export { createDepotVisits, way };
