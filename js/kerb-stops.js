const SPACING = 20, CORNER = 15; // m
const INSET = 0.95; // m from the kerb
const ARM = 6.5; // m at most between the lane and the kerb

// Places on the pavement next to the kerb lane, right or left of the road: x, z on the pavement, lane beside it, facing the road
function kerbStops(edges) {
  const stops = [];
  for (const e of edges) {
    if (e.len < CORNER * 2 + 8 || !e.moves.length) continue;
    const lane = e.lanes[e.lanes.length - 1], side = Math.sign(lane) || 1, out = side * (e.half + INSET);
    if (Math.abs(out - lane) > ARM) continue;
    for (let s = CORNER; s <= e.len - CORNER; s += SPACING) {
      const x = e.sx + e.dx * s, z = e.sz + e.dz * s;
      stops.push({ x: x + e.rx * out, z: z + e.rz * out, lane: { x: x + e.rx * lane, z: z + e.rz * lane }, facing: Math.atan2(-e.rx * side, -e.rz * side) });
    }
  }
  return stops;
}

// Finds free places for people to be picked up or dropped off
class KerbStops {
  constructor(edges, world, random = Math.random) {
    this.all = kerbStops(edges);
    this.world = world;
    this.random = random;
    this.checked = new Map();
    this.contact = {};
  }

  // Nothing stands within r m of a place at height y
  clear({ x, z }, y, r) {
    const { colliders, contact } = this.world;
    return !colliders(x, z, r + 1).some((c) => contact(c, x, y + 1, z, r, this.contact));
  }

  // On a pavement a step above the road, with nothing in the way
  isFree(stop) {
    if (!this.checked.has(stop)) {
      const { ground } = this.world;
      const road = ground(stop.lane.x, stop.lane.z), walk = ground(stop.x, stop.z);
      this.checked.set(stop, walk - road > 0.08 && walk - road < 0.5 && this.clear(stop, walk, 0.5) && this.clear(stop.lane, road, 1.1));
    }
    return this.checked.get(stop);
  }

  // One between `min` and `max` m from (x, z), at least `apart` m from the `taken` ones
  pick({ x, z }, min, max, taken = [], apart = 0) {
    const around = this.all.filter((stop) => {
      const far = Math.hypot(stop.x - x, stop.z - z);
      return far >= min && far <= max && taken.every((other) => Math.hypot(other.x - stop.x, other.z - stop.z) >= apart);
    });
    while (around.length) {
      const i = Math.floor(this.random() * around.length);
      if (this.isFree(around[i])) return around[i];
      around[i] = around[around.length - 1];
      around.pop();
    }
    return null;
  }
}

export { KerbStops, kerbStops };
