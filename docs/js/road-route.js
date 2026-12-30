const NODES = 500; // looked at per search
const NARROW = 3; // times as far, for a road that is not wide

// Adds to a list kept in order of cost, the cheapest last
function insert(open, entry) {
  let low = 0, high = open.length;
  while (low < high) {
    const middle = (low + high) >> 1;
    if (open[middle].cost > entry.cost) low = middle + 1;
    else high = middle;
  }
  open.splice(low, 0, entry);
}

// The first road of the way from `node` that ends nearest to (x, z). leaving: the roads that start at each node.
function firstEdgeTo(leaving, node, x, z) {
  const open = [{ node, walked: 0, cost: 0, first: null }], done = new Set();
  let best = null, nearest = Infinity;
  while (open.length && done.size < NODES) {
    const { node: at, walked, first } = open.pop();
    if (done.has(at)) continue;
    done.add(at);
    for (const e of leaving.get(at) || []) {
      if (done.has(e.to)) continue;
      const far = Math.hypot(e.sx + e.dx * e.len - x, e.sz + e.dz * e.len - z);
      const total = walked + e.len * (e.wide === false ? NARROW : 1), start = first ?? e;
      if (far < nearest) [best, nearest] = [start, far];
      insert(open, { node: e.to, walked: total, cost: total + far, first: start });
    }
    if (nearest < 20) break;
  }
  return best;
}

export { firstEdgeTo };
