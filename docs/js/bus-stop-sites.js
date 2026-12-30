// Where the buses stop: a shelter on the pavement between the two doors of a bus that stands at `s` along its street.
const APART = 180, OTHER = 60, SAME = 24; // m between stops of one avenue, and between any two; how wide an avenue is
const ROOM = 16, QUEUE = 26, STEP = 2; // m from a stop to the end of its street, and to its start
const SHELTER = { along: 1.65, half: 2, out: 0.85 }; // m: its middle from the middle of the bus, half its length, from the kerb
const DOORS = [4.89, -1.54]; // m along the bus
const LINES = ['B7', 'B12', 'B31', 'B44', 'B60', 'B83'];

const place = (e, s, out) => ({ x: e.sx + e.dx * s + e.rx * (e.half + out), z: e.sz + e.dz * s + e.rz * (e.half + out) });

// free(x, z, r): nothing stands there. height(x, z): of the ground
function busStopSites(edges, free, height) {
  const sites = [];

  function fits(e, s) {
    const road = height(...Object.values(place(e, s, -1)));
    const step = height(...Object.values(place(e, s, SHELTER.out))) - road;
    if (step < 0.08 || step > 0.4) return false;
    for (let a = -SHELTER.half; a <= SHELTER.half; a += 0.8) {
      const { x, z } = place(e, s + SHELTER.along + a, SHELTER.out);
      if (Math.abs(height(x, z) - road - step) > 0.1 || !free(x, z, 0.62)) return false;
    }
    return DOORS.every((a) => {
      const { x, z } = place(e, s + a, 0.6);
      return Math.abs(height(x, z) - road - step) < 0.1 && free(x, z, 0.45);
    });
  }

  for (const e of edges) {
    const lane = e.lanes[e.lanes.length - 1];
    if (e.axis !== 'ave' || e.lanes.length < 2 || e.len < ROOM + QUEUE || e.half - lane > 4.6 || !e.moves.length) continue;
    for (let s = e.len - ROOM; s >= QUEUE; s -= STEP) {
      const { x, z } = place(e, s, 0);
      const crowded = sites.some((o) => {
        const dx = Math.abs(o.x - x), dz = Math.abs(o.z - z), far = Math.hypot(dx, dz);
        return far < OTHER || (far < APART && dx < SAME && o.edge.dx * e.dx + o.edge.dz * e.dz > 0.7);
      });
      if (crowded) break;
      if (!fits(e, s)) continue;
      sites.push({
        edge: e, s, x, z, y: height(...Object.values(place(e, s, SHELTER.out))), yaw: Math.atan2(e.dx, e.dz), line: LINES[sites.length % LINES.length],
        lane: { x: e.sx + e.dx * s + e.rx * lane, z: e.sz + e.dz * s + e.rz * lane },
        // along: m ahead of the middle of the bus, out: m from the kerb
        at: (along, out) => place(e, s + along, out)
      });
      break;
    }
  }
  return sites;
}

export { busStopSites, SHELTER, DOORS };
