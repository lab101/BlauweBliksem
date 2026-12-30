import { firstEdgeTo } from './road-route.js';

const CORNER = 4; // m from the end of a road where the next one is chosen
const CLOSE = 40; // m from its target: nearer than this it just strolls

const angleTo = (from, to) => Math.atan2(Math.sin(to - from), Math.cos(to - from));

// The road to take at the end of `edge`: mostly straight on or towards (tx, tz), along the wider roads. It only turns
// back where there is no other way.
function nextEdge(edge, leaving, { tx = 0, tz = 0, random = Math.random } = {}) {
  let best = null, most = -Infinity;
  for (const e of leaving) {
    const straight = e.dx * edge.dx + e.dz * edge.dz;
    const towards = e.dx * tx + e.dz * tz;
    const score = straight * 0.7 + towards * 1.6 + Math.min(4, e.lanes.length) * 0.25 + random() * 0.8 - (straight < -0.5 ? 20 : 0);
    if (score > most) [best, most] = [e, score];
  }
  return best;
}

const reversed = (e) => ({ ...e, from: e.to, to: e.from, sx: e.sx + e.dx * e.len, sz: e.sz + e.dz * e.len, dx: -e.dx, dz: -e.dz });

// Walks the road network without ever leaving the ground it is on: its position only changes by its own steps
class RoadWalker {
  constructor(edges, { speed, turnRate = 0.7, random = Math.random }) {
    this.speed = speed;
    this.turnRate = turnRate;
    this.random = random;
    this.edges = edges;
    this.leaving = new Map();
    for (const e of edges) {
      if (!this.leaving.has(e.from)) this.leaving.set(e.from, []);
      this.leaving.get(e.from).push(e);
    }
    this.edge = null;
    this.x = this.z = this.heading = 0;
  }

  place(edge) {
    this.edge = edge;
    this.crossing = false;
    this.x = edge.sx + edge.dx * edge.len / 2;
    this.z = edge.sz + edge.dz * edge.len / 2;
    this.heading = Math.atan2(edge.dx, edge.dz);
  }

  // Walks towards (px, pz); returns the distance covered
  step(dt, px, pz, pace = 1) {
    const { edge } = this;
    const goalX = this.crossing ? edge.sx : edge.sx + edge.dx * edge.len;
    const goalZ = this.crossing ? edge.sz : edge.sz + edge.dz * edge.len;
    if (Math.hypot(goalX - this.x, goalZ - this.z) < CORNER) {
      if (this.crossing) this.crossing = false;
      else {
        const away = Math.hypot(px - this.x, pz - this.z);
        const route = away > CLOSE ? firstEdgeTo(this.leaving, edge.to, px, pz) : null;
        this.edge = route || nextEdge(edge, this.leaving.get(edge.to) || [], { random: this.random }) || reversed(edge);
        this.crossing = true;
      }
      return 0;
    }
    const turn = angleTo(this.heading, Math.atan2(goalX - this.x, goalZ - this.z));
    this.heading += Math.max(-this.turnRate * dt, Math.min(this.turnRate * dt, turn));
    const distance = this.speed * pace * Math.max(0.12, Math.cos(turn)) * dt;
    this.x += Math.sin(this.heading) * distance;
    this.z += Math.cos(this.heading) * distance;
    return distance;
  }
}

export { RoadWalker, angleTo, nextEdge };
