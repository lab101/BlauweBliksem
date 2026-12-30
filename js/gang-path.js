import { nextEdge } from './creature-walk.js';

const STEP = 1.5; // m between the points of the path
const BEHIND = 90; // m of path kept behind

// The line two rows of motorcycles ride along on a road: between the two middle lanes, or down the only one
function ridingLine({ lanes }) {
  const right = Math.floor(lanes.length / 2);
  return (lanes[Math.max(0, right - 1)] + lanes[right]) / 2;
}

// A smooth line through the streets that grows ahead of whoever follows it. s: the distance along it.
class GangPath {
  constructor(edge, random = Math.random) {
    this.random = random;
    this.points = [];
    this.first = 0; // the number of points already dropped
    this.edge = edge;
    this.straight(edge, 0);
  }

  add(x, z) { this.points.push({ x, z }); }

  straight(edge, from) {
    const side = ridingLine(edge);
    const count = Math.max(1, Math.round((edge.len - from) / STEP));
    for (let i = this.points.length ? 1 : 0; i <= count; i++) {
      const s = from + (edge.len - from) * i / count;
      this.add(edge.sx + edge.dx * s + edge.rx * side, edge.sz + edge.dz * s + edge.rz * side);
    }
  }

  turn(from, to) {
    const a = ridingLine(from), b = ridingLine(to);
    const x0 = from.sx + from.dx * from.len + from.rx * a, z0 = from.sz + from.dz * from.len + from.rz * a;
    const x3 = to.sx + to.rx * b, z3 = to.sz + to.rz * b;
    const far = Math.hypot(x3 - x0, z3 - z0), pull = far * 0.4;
    const count = Math.max(2, Math.round(far * 1.1 / STEP));
    for (let i = 1; i <= count; i++) {
      const t = i / count, u = 1 - t;
      const p = u * u * u, q = 3 * u * u * t, r = 3 * u * t * t, w = t * t * t;
      this.add(p * x0 + q * (x0 + from.dx * pull) + r * (x3 - to.dx * pull) + w * x3, p * z0 + q * (z0 + from.dz * pull) + r * (z3 - to.dz * pull) + w * z3);
    }
  }

  get end() { return (this.first + this.points.length - 1) * STEP; }

  // Makes the path reach s, heading for (tx, tz) seen from its end. Returns false where the road stops.
  reach(s, tx, tz) {
    while (this.end < s) {
      const last = this.points[this.points.length - 1];
      const far = Math.hypot(tx - last.x, tz - last.z) || 1;
      const next = nextEdge(this.edge, this.edge.moves.map((move) => move.to), { tx: (tx - last.x) / far, tz: (tz - last.z) / far, random: this.random });
      if (!next) return false;
      this.turn(this.edge, next);
      this.straight(next, 0);
      this.edge = next;
    }
    return true;
  }

  forget(s) {
    const spare = Math.floor((s - BEHIND) / STEP) - this.first;
    if (spare < 40) return;
    this.points.splice(0, spare);
    this.first += spare;
  }

  // Position and direction at s
  at(s, out) {
    const k = Math.max(0, Math.min(this.points.length - 1.001, s / STEP - this.first));
    const i = Math.floor(k), t = k - i;
    const a = this.points[Math.max(0, i - 1)], b = this.points[i], c = this.points[i + 1], d = this.points[Math.min(this.points.length - 1, i + 2)];
    out.x = b.x + (c.x - b.x) * t;
    out.z = b.z + (c.z - b.z) * t;
    const dx = (c.x - a.x) * (1 - t) + (d.x - b.x) * t, dz = (c.z - a.z) * (1 - t) + (d.z - b.z) * t;
    const length = Math.hypot(dx, dz) || 1;
    out.dx = dx / length;
    out.dz = dz / length;
    return out;
  }
}

export { GangPath, ridingLine };
