import { GEO } from './nyc-geodata.js';

// The depots of the truck firms, from the map. Each has a frame of its own: the middle of the lot at the kerb, +z to
// the street, -x the way the traffic in front of it goes.
const { lot: LOT, sites: SITES } = GEO.depots;
const WALK = 4.6, FRONT = -14.6, BACK = -LOT.deep, HALF = LOT.half; // m: sidewalk, front and back wall of the hall
const HIGH = 9.2, ROOF = 8.4, WALL = 0.5, GROUND = 0.22;
const GATE = { in: 10, out: -10, half: 2.8, high: 4.4 };
const BAYS = [-4.7, 0.1]; // where trucks stand in front of the hall, tail to the wall
const NOSE = -5.4; // z of the nose of a parked truck

const depots = SITES.map((site) => {
  const s = site.side, turn = s * Math.PI / 2;
  return {
    ...site, turn,
    toWorld: (x, z) => [site.x + z * s, site.z - x * s],
    toLocal: (x, z) => [(site.z - z) * s, (x - site.x) * s]
  };
});

const depotAt = (x, z, margin = 0) => depots.find((d) => {
  const [a, b] = d.toLocal(x, z);
  return Math.abs(a) < HALF + margin && b < margin && b > BACK - margin;
}) ?? null;

// In front of a depot: no lamps, trees or stands on the sidewalk
const onFrontage = (x, z, margin = 1) => depots.some((d) => {
  const [a, b] = d.toLocal(x, z);
  return Math.abs(a) < HALF + margin && b < 1 && b > FRONT - 1;
});

// The halls on the map: [x, z, x, z, ...]
const depotRings = () => depots.map((d) => [[-HALF, BACK], [HALF, BACK], [HALF, FRONT], [-HALF, FRONT]].flatMap(([x, z]) => d.toWorld(x, z)));

function box(d, x0, x1, z0, z1, top, extra) {
  const [ax, az] = d.toWorld(x0, z0), [bx, bz] = d.toWorld(x1, z1);
  return { minX: Math.min(ax, bx), maxX: Math.max(ax, bx), minZ: Math.min(az, bz), maxZ: Math.max(az, bz), minY: 0, maxY: top, depot: true, ...extra };
}

// The walls with the gates left open, what stands along the back wall, the parked trucks and the low walls of the yard
function depotColliders() {
  const { half } = GATE, list = [];
  for (const d of depots) {
    const front = [-HALF, GATE.out - half, GATE.out + half, GATE.in - half, GATE.in + half, HALF];
    for (let i = 0; i < 6; i += 2) list.push(box(d, front[i], front[i + 1], FRONT - WALL, FRONT, HIGH));
    list.push(box(d, -HALF, HALF, BACK, BACK + WALL, HIGH));
    for (const s of [-1, 1]) {
      list.push(box(d, s * HALF, s * (HALF - WALL), BACK, FRONT, HIGH), box(d, s * HALF, s * (HALF - 0.35), FRONT, -WALK, 1.1));
    }
    list.push(box(d, -5.6, 5.6, BACK, BACK + 3.4, 5));
    const [long, wide] = d.firm === 'parcel' ? [6.1, 0.98] : [8.95, 1.2];
    for (const x of BAYS) list.push(box(d, x - wide, x + wide, NOSE - long, NOSE, 3.3));
  }
  return list;
}

export { BACK, BAYS, FRONT, GATE, GROUND, HALF, HIGH, NOSE, ROOF, WALK, WALL, depotAt, depotColliders, depotRings, depots, onFrontage };
