const NEAR = 55, FAR = 450; // m from a portal
const AWAY = 500; // m from where the last round was
const MEMORY = 'blauwe-bliksem-start';

// Spots on the right-hand lane of a clear road that lead to a portal, grouped by portal
function startSpots(edges, portals) {
  const byPortal = portals.map(() => []);
  for (const e of edges) {
    if (e.len < 45 || !e.moves.length) continue;
    const lane = e.lanes[e.lanes.length - 1], s = e.len * 0.3;
    const x = e.sx + e.dx * s + e.rx * lane, z = e.sz + e.dz * s + e.rz * lane;
    portals.forEach((p, i) => {
      const dx = p.x - x, dz = p.z - z, far = Math.hypot(dx, dz);
      if (far > NEAR && far < FAR && (e.dx * dx + e.dz * dz) / far > 0.35) byPortal[i].push({ x, z, heading: Math.atan2(e.dx, e.dz) });
    });
  }
  return byPortal.filter((spots) => spots.length);
}

// Picks where a round starts: another part of the city every time, also after a reload
class RoundStart {
  constructor(edges, portals, storage, random = Math.random) {
    this.groups = startSpots(edges, portals);
    this.storage = storage;
    this.random = random;
    try {
      this.last = JSON.parse(storage.getItem(MEMORY));
    } catch { /* Storage may be disabled. */ }
  }

  next() {
    const pick = (list) => list[Math.floor(this.random() * list.length)];
    const { last } = this;
    const others = this.groups.map((spots) => spots.filter((p) => !last || Math.hypot(p.x - last.x, p.z - last.z) > AWAY)).filter((spots) => spots.length);
    const spot = pick(pick(others));
    this.last = { x: spot.x, z: spot.z };
    try {
      this.storage.setItem(MEMORY, JSON.stringify(this.last));
    } catch { /* Storage may be disabled. */ }
    return spot;
  }
}

export { RoundStart, startSpots };
