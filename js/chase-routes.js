const CELL = 60, REACH = 800; // m

// The way over the roads to one moving goal, shared by everyone who is after it. Roads count both ways.
class ChaseRoutes {
  constructor(edges) {
    this.cells = new Map();
    this.nodes = new Map();
    this.ways = new Map(); // node -> { cost, next }
    this.goal = null;
    const node = (key, x, z) => {
      if (!this.nodes.has(key)) this.nodes.set(key, { x: key.x ?? x, z: key.z ?? z, links: [] });
      return this.nodes.get(key);
    };
    for (const e of edges) {
      const a = node(e.from, e.sx, e.sz), b = node(e.to, e.sx + e.dx * e.len, e.sz + e.dz * e.len);
      const road = { a, b, len: Math.hypot(b.x - a.x, b.z - a.z) || 0.1, edge: e };
      a.links.push(road);
      b.links.push(road);
      const steps = Math.ceil(road.len / (CELL / 3));
      for (let i = 0; i <= steps; i++) {
        const key = this.cell(a.x + (b.x - a.x) * i / steps, a.z + (b.z - a.z) * i / steps);
        if (!this.cells.has(key)) this.cells.set(key, new Set());
        this.cells.get(key).add(road);
      }
    }
  }

  cell(x, z) { return (Math.floor(x / CELL) + 5000) * 10000 + Math.floor(z / CELL) + 5000; }

  // The nearest place on a road: { road, t, x, z, far }
  nearest(x, z) {
    let best = null;
    for (let ix = -1; ix <= 1; ix++) {
      for (let iz = -1; iz <= 1; iz++) {
        for (const road of this.cells.get(this.cell(x + ix * CELL, z + iz * CELL)) ?? []) {
          const { a, b, len } = road, dx = b.x - a.x, dz = b.z - a.z;
          const t = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / (len * len)));
          const px = a.x + dx * t, pz = a.z + dz * t, far = Math.hypot(px - x, pz - z);
          if (!best || far < best.far) best = { road, t, x: px, z: pz, far };
        }
      }
    }
    return best;
  }

  aim(x, z) {
    const end = this.nearest(x, z);
    this.ways.clear();
    this.goal = end && { ...end, tx: x, tz: z };
    if (!end) return;
    const { road, t } = end, open = [[road.a, t * road.len, null], [road.b, (1 - t) * road.len, null]];
    while (open.length) {
      let low = 0;
      for (let i = 1; i < open.length; i++) if (open[i][1] < open[low][1]) low = i;
      const [node, cost, next] = open[low];
      open[low] = open[open.length - 1];
      open.pop();
      if (this.ways.has(node) || cost > REACH) continue;
      this.ways.set(node, { cost, next });
      for (const link of node.links) {
        const other = link.a === node ? link.b : link.a;
        if (!this.ways.has(other)) open.push([other, cost + link.len, node]);
      }
    }
  }

  // The point `reach` m further along the way from (x, z) to the goal; null when no road leads there
  ahead(x, z, reach) {
    const start = this.goal && this.nearest(x, z);
    if (!start) return null;
    const { road, t } = start;
    let from = start, to;
    if (road === this.goal.road) to = null;
    else {
      const a = (this.ways.get(road.a)?.cost ?? Infinity) + t * road.len, b = (this.ways.get(road.b)?.cost ?? Infinity) + (1 - t) * road.len;
      if (Math.min(a, b) === Infinity) return null;
      to = a < b ? road.a : road.b;
    }
    for (let left = reach; ;) {
      const point = to ?? { x: this.goal.tx, z: this.goal.tz }, long = Math.hypot(point.x - from.x, point.z - from.z);
      if (long >= left) return { x: from.x + (point.x - from.x) * left / long, z: from.z + (point.z - from.z) * left / long };
      if (!to) return point;
      left -= long;
      from = to;
      to = this.ways.get(to)?.next ?? null;
    }
  }

  // The end of the road at (x, z) that lies farther from (px, pz)
  away(x, z, px, pz) {
    const start = this.nearest(x, z);
    if (!start) return null;
    const far = (n) => Math.hypot(n.x - px, n.z - pz) + (Math.hypot(n.x - x, n.z - z) < 8 ? -30 : 0);
    const { a, b } = start.road, end = far(a) > far(b) ? a : b;
    if (Math.hypot(end.x - x, end.z - z) > 8) return end;
    return end.links.map((link) => (link.a === end ? link.b : link.a)).reduce((best, n) => (far(n) > far(best) ? n : best), end);
  }
}

export { ChaseRoutes };
