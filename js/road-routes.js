const CELL = 80; // m
const JOINS = 9; // m between a side road's end and the main network
const REACH = 16; // m from the middle of the road that still counts as on it
const DETOUR = 1.3; // side roads and highways count as longer, so routes prefer the main network

const length = (pts) => pts.reduce((sum, p, i) => (i ? sum + Math.hypot(p.x - pts[i - 1].x, p.z - pts[i - 1].z) : 0), 0);

// The point on a line nearest to (x, z), `along` m from its start
function nearestOn(pts, x, z) {
  let best = null, before = 0;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], dx = pts[i].x - a.x, dz = pts[i].z - a.z, long = Math.hypot(dx, dz);
    if (long < 1e-6) continue;
    const t = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / (long * long)));
    const px = a.x + dx * t, pz = a.z + dz * t, far = Math.hypot(px - x, pz - z);
    if (!best || far < best.far) best = { far, x: px, z: pz, along: before + long * t, leg: i };
    before += long;
  }
  return best;
}

class MinHeap {
  constructor() { this.items = []; }
  get size() { return this.items.length; }

  push(cost, value) {
    const { items } = this;
    let i = items.push({ cost, value }) - 1;
    for (let up; i && items[up = (i - 1) >> 1].cost > items[i].cost; i = up) [items[i], items[up]] = [items[up], items[i]];
  }

  pop() {
    const { items } = this, top = items[0], last = items.pop();
    if (items.length) {
      items[0] = last;
      for (let i = 0; ;) {
        let low = i;
        for (const k of [2 * i + 1, 2 * i + 2]) if (k < items.length && items[k].cost < items[low].cost) low = k;
        if (low === i) break;
        [items[i], items[low]] = [items[low], items[i]];
        i = low;
      }
    }
    return top;
  }
}

// Along the middle of the road, or along its right-hand lane where something stands in the middle
function lineOf(e, blocked) {
  const middle = [e.from, { x: e.x0, z: e.z0 }, { x: e.x0 + e.dx * e.span, z: e.z0 + e.dz * e.span }, e.to];
  if (!blocked(middle)) return middle;
  const lane = e.lanes[e.lanes.length - 1];
  const at = (s) => ({ x: e.sx + e.dx * s + e.rx * lane, z: e.sz + e.dz * s + e.rz * lane });
  return [e.from, at(0), at(e.len), e.to];
}

// Finds the way over the roads: the streets the traffic drives on (`edges`), and `roads` ({ pts }) for the rest where
// they are not `blocked`
class RoadRoutes {
  constructor(edges, roads = [], blocked = () => false) {
    this.blocked = blocked;
    this.cells = new Map();
    this.links = new Map(); // node -> links
    const done = new Map();
    for (const e of edges) {
      if (done.get(e.to)?.has(e.from)) continue;
      if (!done.has(e.from)) done.set(e.from, new Set());
      done.get(e.from).add(e.to);
      this.join(e.from, e.to, lineOf(e, blocked));
    }
    this.addRoads(roads);
  }

  // Only the stretches the network does not have already
  addRoads(roads) {
    const main = (p) => this.nearest(p.x, p.z, JOINS);
    const nodes = new Map(), extra = [];
    const node = (p) => {
      const key = `${Math.round(p.x)},${Math.round(p.z)}`;
      if (!nodes.has(key)) nodes.set(key, { x: p.x, z: p.z, main: main(p) });
      return nodes.get(key);
    };
    for (const { pts } of roads) {
      for (let i = 1; i < pts.length; i++) {
        const a = node(pts[i - 1]), b = node(pts[i]);
        if (a === b || (a.main && b.main && main({ x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 })) || this.blocked([a, b])) continue;
        extra.push([a, b]);
      }
    }
    // Leave out the ones that do not lead to the network
    const linked = new Set([...nodes.values()].filter((n) => n.main));
    for (let before = -1; before < linked.size;) {
      before = linked.size;
      for (const [a, b] of extra) if (linked.has(a) !== linked.has(b)) linked.add(a).add(b);
    }
    const joined = new Set();
    for (const [a, b] of extra) {
      if (!linked.has(a)) continue;
      this.join(a, b, [a, b], DETOUR);
      for (const n of [a, b]) {
        if (!n.main || joined.has(n)) continue;
        joined.add(n);
        const { link, along } = n.main;
        this.join(n, link.a, [n, ...this.part(link, along, 0)]);
        this.join(n, link.b, [n, ...this.part(link, along, link.length)]);
      }
    }
  }

  join(a, b, pts, detour = 1) {
    const link = { a, b, pts, length: length(pts), detour };
    for (const n of [a, b]) {
      if (!this.links.has(n)) this.links.set(n, []);
      this.links.get(n).push(link);
    }
    const seen = new Set();
    for (let i = 1; i < pts.length; i++) {
      const p = pts[i - 1], q = pts[i], steps = Math.ceil(Math.hypot(q.x - p.x, q.z - p.z) / (CELL / 4)) || 1;
      for (let k = 0; k <= steps; k++) {
        const key = this.cell(p.x + (q.x - p.x) * k / steps, p.z + (q.z - p.z) * k / steps);
        if (seen.has(key)) continue;
        seen.add(key);
        if (!this.cells.has(key)) this.cells.set(key, []);
        this.cells.get(key).push(link);
      }
    }
  }

  cell(x, z) { return (Math.floor(x / CELL) + 5000) * 10000 + Math.floor(z / CELL) + 5000; }

  // The nearest place on a road: { link, along, x, z, far }
  nearest(x, z, within = 3000) {
    let best = null;
    for (let ring = 0; (ring - 1.3) * CELL < Math.min(within, best?.far ?? Infinity); ring++) {
      for (let ix = -ring; ix <= ring; ix++) {
        for (let iz = -ring; iz <= ring; iz += Math.abs(ix) === ring ? 1 : Math.max(1, 2 * ring)) {
          for (const link of this.cells.get(this.cell(x + ix * CELL, z + iz * CELL)) ?? []) {
            const at = nearestOn(link.pts, x, z);
            if (at && at.far <= within && (!best || at.far < best.far)) best = { ...at, link };
          }
        }
      }
    }
    return best;
  }

  // The line of a link between two distances along it
  part(link, from, to) {
    const back = from > to, low = Math.min(from, to), high = Math.max(from, to), out = [];
    let before = 0;
    const at = (a, b, long, s) => ({ x: a.x + (b.x - a.x) * (s - before) / long, z: a.z + (b.z - a.z) * (s - before) / long });
    for (let i = 1; i < link.pts.length; i++) {
      const a = link.pts[i - 1], b = link.pts[i], long = Math.hypot(b.x - a.x, b.z - a.z);
      if (long > 1e-6 && before + long >= low && before <= high) {
        if (!out.length) out.push(at(a, b, long, Math.max(low, before)));
        out.push(at(a, b, long, Math.min(high, before + long)));
      }
      before += long;
    }
    return back ? out.reverse() : out;
  }

  // How far every junction is from the goal, and which link to take there
  field(goal) {
    if (this.goal && this.goal.x === goal.x && this.goal.z === goal.z) return this.goal;
    const end = this.nearest(goal.x, goal.z), ways = new Map(), heap = new MinHeap();
    const reach = (node, cost, link) => {
      if (cost >= (ways.get(node)?.cost ?? Infinity)) return;
      ways.set(node, { cost, link });
      heap.push(cost, node);
    };
    if (end) {
      reach(end.link.a, end.along * end.link.detour, null);
      reach(end.link.b, (end.link.length - end.along) * end.link.detour, null);
    }
    while (heap.size) {
      const { cost, value } = heap.pop();
      if (cost > ways.get(value).cost) continue;
      for (const link of this.links.get(value)) reach(link.a === value ? link.b : link.a, cost + link.length * link.detour, link);
    }
    return (this.goal = { x: goal.x, z: goal.z, end, ways });
  }

  reaches(road, place) { return road.far < REACH && !this.blocked([road, place]); }

  // Points from (x, z) to the goal over the roads; empty when no road leads there
  find(x, z, goal) {
    const { end, ways } = this.field(goal), start = end && this.nearest(x, z);
    if (!start) return [];
    const { link, along } = start, out = this.reaches(start, { x, z }) ? [{ x, z }] : [];
    const a = (ways.get(link.a)?.cost ?? Infinity) + along * link.detour;
    const b = (ways.get(link.b)?.cost ?? Infinity) + (link.length - along) * link.detour;
    if (link === end.link && Math.abs(along - end.along) * link.detour <= Math.min(a, b)) out.push(...this.part(link, along, end.along));
    else {
      if (Math.min(a, b) === Infinity) return [];
      let node = a < b ? link.a : link.b;
      out.push(...this.part(link, along, node === link.a ? 0 : link.length));
      for (let way = ways.get(node); way.link; way = ways.get(node)) {
        const ahead = way.link.a === node;
        out.push(...(ahead ? way.link.pts : [...way.link.pts].reverse()));
        node = ahead ? way.link.b : way.link.a;
      }
      out.push(...this.part(end.link, node === end.link.a ? 0 : end.link.length, end.along));
    }
    if (this.reaches(end, goal)) out.push({ x: goal.x, z: goal.z });
    return out;
  }
}

export { RoadRoutes };
