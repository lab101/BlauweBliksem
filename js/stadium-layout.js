import { GEO } from './nyc-geodata.js';

// The place and shape of the stadium, from the map: a dirt floor with round corners, stands around it and a gate at both ends
const PLACE = GEO.stadium, { x: X, z: Z, corner: CORNER, stands: STANDS, gate: GATE } = PLACE, [HALF_X, HALF_Z] = PLACE.half;
const FLOOR = 0.3, SIDEWALK = 0.22; // m: the dirt lies on the sidewalk of the block
const EDGE = 2.5, FACE = 1.1; // m over which a ramp falls away at its sides and at its lip
const PITCH = 2.15, CAR = { half: 0.95, long: 2.25, tall: 1.38, flat: 0.62 }; // m: cars to crush, side by side
const LOW_ROWS = 12, HIGH_ROWS = 10;
const clamp01 = (v) => Math.max(0, Math.min(1, v));
const smooth = (v) => { const t = clamp01(v); return t * t * (3 - 2 * t); };

// From the edge of the floor, in metres outwards. u, v: from the middle of the stadium
function outside(u, v) {
  const a = Math.abs(u) - HALF_X + CORNER, b = Math.abs(v) - HALF_Z + CORNER;
  return Math.hypot(Math.max(a, 0), Math.max(b, 0)) + Math.min(Math.max(a, b), 0) - CORNER;
}

function jumpHeight([x, z, turned, high, ramp, gap, half, , flat], u, v) {
  const along = Math.abs(turned ? v - z : u - x), aside = Math.abs(turned ? u - x : v - z);
  if (along > gap / 2 + ramp || aside > half + EDGE) return 0;
  const side = smooth(1 - (aside - half) / EDGE);
  if (along < gap / 2) return high * side * (flat ? 1 : clamp01(1 - (gap / 2 - along) / FACE));
  return high * side * (1 - (along - gap / 2) / ramp) ** 1.35;
}

function bumpHeight([x, z, long, half, high, pitch], u, v) {
  const along = u - x + long / 2, aside = Math.abs(v - z);
  if (along < 0 || along > long || aside > half + 1.5) return 0;
  return high * smooth(1 - (aside - half) / 1.5) * (0.5 - 0.5 * Math.cos(along / pitch * Math.PI * 2));
}

// The dirt above FLOOR
function shapeOf(u, v) {
  const out = outside(u, v);
  let y = 0;
  for (const jump of PLACE.jumps) y = Math.max(y, jumpHeight(jump, u, v));
  for (const bumps of PLACE.bumps) y = Math.max(y, bumpHeight(bumps, u, v));
  // Banked corners
  const bend = smooth((Math.abs(u) - HALF_X + CORNER) / 16) * smooth((Math.abs(v) - HALF_Z + CORNER) / 16);
  y = Math.max(y, 2.3 * bend * clamp01((out + 10) / 10) ** 1.7);
  const loose = 0.05 * (Math.sin(u * 0.61 + v * 0.23) + Math.sin(v * 0.47 - u * 0.19 + 2)) + 0.05;
  return y + Math.max(0, loose) * smooth(-out / 4) * smooth((HALF_X - 4 - Math.abs(u)) / 8);
}

// One height a metre: what is drawn is what is driven on
const COLUMNS = HALF_X * 2 + 1, ROWS = HALF_Z * 2 + 1, heights = new Float32Array(COLUMNS * ROWS);
for (let j = 0; j < ROWS; j++) for (let i = 0; i < COLUMNS; i++) heights[j * COLUMNS + i] = shapeOf(i - HALF_X, j - HALF_Z);

function dirt(u, v) {
  const x = Math.max(0, Math.min(COLUMNS - 1.001, u + HALF_X)), z = Math.max(0, Math.min(ROWS - 1.001, v + HALF_Z)), i = Math.floor(x), j = Math.floor(z), k = j * COLUMNS + i, s = x - i, t = z - j;
  // The two triangles of a cell, as they are drawn
  const a = heights[k], b = heights[k + 1], c = heights[k + COLUMNS], d = heights[k + COLUMNS + 1];
  return s + t < 1 ? a + (b - a) * s + (c - a) * t : d + (c - d) * (1 - s) + (b - d) * (1 - t);
}

const inStadium = (x, z, margin = 0) => Math.abs(x - X) < HALF_X + STANDS + margin && Math.abs(z - Z) < HALF_Z + STANDS + margin;
const inGate = (u, v) => Math.abs(v) < GATE && Math.abs(u) >= HALF_X - 0.5;

// Height of the ground, or null outside the stadium
function stadiumHeight(x, z) {
  const u = x - X, v = z - Z;
  if (outside(u, v) < 0) return FLOOR + dirt(u, v);
  return inGate(u, v) && Math.abs(u) < HALF_X + STANDS ? FLOOR - (FLOOR - SIDEWALK) * clamp01((Math.abs(u) - HALF_X) / STANDS) : null;
}

// Burning hoops over the gaps: the middle, the way through (along x or z) and the size
const HOOP = 4.7;
const hoops = PLACE.jumps.map(([x, z, turned, high]) => ({ x: X + x, y: FLOOR + high + 2.5, z: Z + z, turned, r: HOOP }));

// The hoop that something at (x, y, z) goes through on its way from (px, pz)
const hoopBetween = (px, pz, x, y, z) => hoops.find((h) => {
  const from = h.turned ? pz - h.z : px - h.x, to = h.turned ? z - h.z : x - h.x, aside = h.turned ? x - h.x : z - h.z;
  return from * to <= 0 && from !== to && Math.hypot(aside, y - h.y) < h.r;
}) ?? null;

// Cars to drive over, in the gaps of the jumps
const crushCars = PLACE.jumps.flatMap(([x, z, turned, , , , , count]) => Array.from({ length: count }, (_, i) => {
  const off = (i - (count - 1) / 2) * PITCH, u = x + (turned ? 0 : off), v = z + (turned ? off : 0);
  return { x: X + u, z: Z + v, yaw: (turned ? Math.PI / 2 : 0) + (i % 2 ? Math.PI : 0) + Math.sin(i * 7 + x) * 0.05, turned, flat: 0, shown: -1 };
}));

// How high the roof of a car to crush is at (x, z), 0 beside them all
function crushHeight(x, z, onCar) {
  let most = 0;
  for (const car of crushCars) {
    const a = Math.abs(car.turned ? z - car.z : x - car.x), b = Math.abs(car.turned ? x - car.x : z - car.z);
    if (a > CAR.half + 0.25 || b > CAR.long) continue;
    onCar?.(car);
    const tall = CAR.tall + (CAR.flat - CAR.tall) * car.flat;
    most = Math.max(most, tall * smooth((CAR.half + 0.25 - a) / 0.5) * smooth((CAR.long - b) / 0.9 + 0.2));
  }
  return most;
}

// Around the floor: points of its edge with the way out, from one gate to the other over the north, and back over the south
function around(step = 4, turn = 9) {
  const half = [], straight = (ax, az, bx, bz, nx, nz) => {
    const n = Math.max(1, Math.round(Math.hypot(bx - ax, bz - az) / step));
    for (let i = 0; i <= n; i++) half.push({ x: ax + (bx - ax) * i / n, z: az + (bz - az) * i / n, nx, nz });
  };
  const bend = (cx, cz, from) => {
    const n = Math.round(90 / turn);
    for (let i = 1; i < n; i++) {
      const a = (from + 90 * i / n) * Math.PI / 180, nx = Math.cos(a), nz = -Math.sin(a);
      half.push({ x: cx + nx * CORNER, z: cz + nz * CORNER, nx, nz });
    }
  };
  straight(HALF_X, -GATE, HALF_X, CORNER - HALF_Z, 1, 0);
  bend(HALF_X - CORNER, CORNER - HALF_Z, 0);
  straight(HALF_X - CORNER, -HALF_Z, CORNER - HALF_X, -HALF_Z, 0, -1);
  bend(CORNER - HALF_X, CORNER - HALF_Z, 90);
  straight(-HALF_X, CORNER - HALF_Z, -HALF_X, -GATE, -1, 0);
  const turnedRound = half.map(({ x, z, nx, nz }) => ({ x: -x, z: -z, nx: -nx, nz: -nz }));
  return [half, turnedRound].map((side) => {
    let s = 0;
    return side.map((p, i) => {
      if (i) s += Math.hypot(p.x - side[i - 1].x, p.z - side[i - 1].z) + 0.001;
      return { ...p, x: X + p.x, z: Z + p.z, s };
    });
  });
}

// The outside as [x0, z0, x1, z1, ...], for the map
const stadiumRing = () => around(20, 15).flatMap((side) => side.flatMap((p) => [p.x + p.nx * STANDS, p.z + p.nz * STANDS]));

// Rows of seats: how far out and how high the feet are
const seatRows = [
  ...Array.from({ length: LOW_ROWS }, (_, i) => ({ out: 1.8 + i * 0.84, y: 2.1 + i * 0.42 })),
  ...Array.from({ length: HIGH_ROWS }, (_, i) => ({ out: 14.2 + i * 0.84, y: 8.4 + i * 0.52 }))
];

// Solid boxes: the stands in three rings, and the sides of the gates
function stadiumColliders() {
  const list = [], add = (cx, cz, hx, hz, sn, cs, minY, maxY) => {
    const ex = Math.abs(cs) * hx + Math.abs(sn) * hz, ez = Math.abs(sn) * hx + Math.abs(cs) * hz;
    list.push({ minX: cx - ex, maxX: cx + ex, minZ: cz - ez, maxZ: cz + ez, minY, maxY, soft: true, stadium: true, ...(Math.min(Math.abs(sn), Math.abs(cs)) > 1e-3 && { obb: { cx, cz, hx, hz, cs, sn } }) });
  };
  for (const side of around(40, 15)) for (let i = 0; i + 1 < side.length; i++) {
    const a = side[i], b = side[i + 1];
    if (Math.hypot(b.x - a.x, b.z - a.z) < 0.01) continue;
    for (const [from, to, top] of [[0, 8, 6], [8, 16, 10], [16, STANDS, 16]]) {
      const p = [a, b].map((q) => [q.x + q.nx * from, q.z + q.nz * from]), o = [a, b].map((q) => [q.x + q.nx * to, q.z + q.nz * to]);
      const wide = Math.hypot(o[1][0] - o[0][0], o[1][1] - o[0][1]) / 2, dx = (b.x - a.x), dz = (b.z - a.z), len = Math.hypot(dx, dz);
      const mx = (p[0][0] + p[1][0] + o[0][0] + o[1][0]) / 4, mz = (p[0][1] + p[1][1] + o[0][1] + o[1][1]) / 4;
      add(mx, mz, (to - from) / 2, wide, dx / len, dz / len, 0, top);
    }
  }
  // Over the gates
  for (const end of [-1, 1]) add(X + end * (HALF_X + STANDS / 2 + 1), Z, STANDS / 2 - 1, GATE + 0.5, 0, 1, 7.2, 15);
  return list;
}

export { CAR, COLUMNS, CORNER, FLOOR, GATE, HOOP, HALF_X, HALF_Z, LOW_ROWS, PLACE, ROWS, SIDEWALK, STANDS, X, Z, around, crushCars, crushHeight, dirt, hoopBetween, hoops, inStadium, outside, seatRows, stadiumColliders, stadiumHeight, stadiumRing };
