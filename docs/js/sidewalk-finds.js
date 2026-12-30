import { createNear } from './near.js';
import { prand } from './random.js';

// What lies and stands on the sidewalks, laid out along the curbs: gutter drains, gratings, sewer covers, grass, bins.
const VENT = { wide: 1.5, long: 2.05, pitch: 2.11, inward: 1.8 }; // m: gratings over the subway
const FLAG = 1.524; // m between the joints (createSidewalkMaterial)
const TOP = 0.22, ROAD = 0.012; // m: height of the sidewalk, and just above the road
// Bins on their own along the curb, and what people put out by the wall
const CURB = ['basket', 'basket', 'basket', 'steel', 'steel'], WALL = [['can', 'can', 'canDark'], ['wheelie', 'wheelieGrey', 'wheelieBlue'], ['bags', 'bagsSmall', 'bags']];
const BINS_APART = Math.sqrt(0.55); // m
const KIND = { drain: 0, grating: 1, cover: 2, turf: 3, inlet: 4, pothole: 5, patch: 6, hatch: 7 };

// blocks: see city-config.js. subways: [{ x, z }]. free(x, z, r): room on the sidewalk there
// Returns { vents: [{ x, y, z }], iron: [{ kind, x, y, z, yaw, wide, long }], grass: [{ x, y, z, plants }], bins: [{ kind, x, z, yaw, lean, size, full }] }
function sidewalkFinds({ blocks, subways = [], free }) {
  const binsNear = createNear(), iron = [], grass = [], bins = [], vents = [], planted = new Set();

  const tuft = (list, x, z, n, small = 1) => {
    list.push({ kind: 'tuft', x, y: TOP - 0.01, z, turn: prand(x, z, n) * 6.28, size: (0.55 + prand(x, z, n + 1) * 0.75) * small, tint: prand(x, z, n + 2), flower: 0 });
  };
  const sow = (plants) => {
    if (plants.length) grass.push({ x: plants[plants.length >> 1].x, y: TOP, z: plants[plants.length >> 1].z, plants });
  };
  const joint = (v) => Math.round(v / FLAG) * FLAG;

  for (const block of blocks) {
    if (block.median || block.park > 0.6) continue;
    const green = prand(block.cx, block.cz, 21) < 0.42, { poly } = block;
    let middleX = 0, middleZ = 0;
    for (const p of poly) { middleX += p.x / poly.length; middleZ += p.z / poly.length; }
    for (let i = 0; i < poly.length; i++) {
      const a = poly[i], b = poly[(i + 1) % poly.length], length = Math.hypot(b.x - a.x, b.z - a.z);
      if (length < 24) continue;
      const dx = (b.x - a.x) / length, dz = (b.z - a.z) / length, turned = (middleX - a.x) * -dz + (middleZ - a.z) * dx > 0 ? 1 : -1;
      const nx = -dz * turned, nz = dx * turned, avenue = Math.abs(dz) > Math.abs(dx), yaw = Math.atan2(dx, dz);
      const at = (s, inward) => [a.x + dx * s + nx * inward, a.z + dz * s + nz * inward], roll = (n) => prand(a.x + b.x, a.z + b.z, n);
      const put = (kind, s, inward, y, wide, long, turn = yaw) => { const [x, z] = at(s, inward); iron.push({ kind, x, y, z, yaw: turn, wide, long }); };

      // Rain runs to the corners
      for (const s of [8.5, length - 8.5]) {
        put(KIND.drain, s, -0.36, ROAD, 0.56, 1.1);
        put(KIND.inlet, s, -0.006, 0.075, 0.12, 1.2, Math.atan2(-nx, -nz));
      }
      if (length > 130) put(KIND.drain, length / 2 + (roll(1) - 0.5) * 20, -0.36, ROAD, 0.56, 1.1);

      // A run of gratings over the subway
      const station = subways.map(({ x, z }) => ({ s: (x - a.x) * dx + (z - a.z) * dz, out: (x - a.x) * nx + (z - a.z) * nz })).find(({ s, out }) => out > 0 && out < 9 && s > 0 && s < length);
      if (station || (avenue ? roll(2) < 0.36 : roll(2) < 0.07)) {
        const many = station ? 7 : 3 + Math.floor(roll(4) * 4), long = many * VENT.pitch, laid = [];
        const from = station ? Math.max(11, Math.min(length - long - 11, station.s + (station.s < length / 2 ? 6 : -6 - long))) : 14 + roll(3) * Math.max(0, length - 30 - long);
        for (let k = 0; k < many; k++) {
          const s = from + k * VENT.pitch;
          if (!free(...at(s, VENT.inward), 1.05)) continue;
          put(KIND.grating, s, VENT.inward, TOP + 0.006, VENT.wide, VENT.long);
          laid.push(s);
        }
        for (const s of laid.length ? [laid[laid.length >> 2], laid[(laid.length * 3) >> 2]] : []) { const [x, z] = at(s, VENT.inward); vents.push({ x, y: TOP, z }); }
      }
      for (let k = 0; k < 2; k++) {
        const s = 12 + roll(5 + k) * (length - 24), inward = 1.3 + roll(7 + k) * 1.5;
        if (roll(9 + k) < 0.4 && free(...at(s, inward), 0.55)) put(KIND.cover, s, inward, TOP + 0.006, 0.72, 0.72, roll(11 + k) * 6.28);
      }

      // Most sidewalks have no bin at all, some have one or two, and here and there a few stand together
      const dice = (k) => prand(a.x * 1.7 + k * 3.1, b.z * 1.3 - k * 7.7, 13), stand = (kinds, s, inward, k) => {
        const [x, z] = at(s, inward);
        if (!free(x, z, 0.42) || binsNear.within(x, z, BINS_APART)) return;
        binsNear.add({ x, z });
        bins.push({ kind: kinds[Math.floor(dice(k) * kinds.length)], x, z, yaw: (k % 1 ? yaw + (turned > 0 ? 1.57 : -1.57) : 0) + (dice(k + 0.1) - 0.5) * (kinds[0] === 'wheelie' ? 0.8 : 6.28), lean: (dice(k + 0.2) - 0.5) * 0.13, size: 0.93 + dice(k + 0.3) * 0.13, full: dice(k + 0.4) });
      };
      if (dice(1) < (avenue ? 0.34 : 0.1)) stand(CURB, 7 + dice(2) ** 1.5 * (length - 14), 0.6 + dice(3) * 0.3, 4);
      if (dice(5) < (avenue ? 0.07 : 0.2)) {
        const kinds = WALL[Math.floor(dice(6) * WALL.length)], from = 9 + dice(7) * (length - 22), many = 1 + Math.floor(dice(8) ** 1.6 * 4);
        for (let k = 0; k < many; k++) stand(kinds, from + k * (0.78 + dice(20 + k) * 0.25), 0.72 + dice(30 + k) * 0.3, 40.5 + k * 2);
      }

      if (!green) continue;
      // Tufts in the joints: along the curb, across the walk now and then, and by the walls
      let plants = [];
      for (let s = 3; s < length - 3; s += 0.5) {
        const wild = prand(Math.floor((a.x + dx * s) / 9), Math.floor((a.z + dz * s) / 9), 31), c = prand(a.x + s * 3.7, a.z - s * 1.9, 32);
        if (c < wild * wild * 0.75) {
          const [x, z] = at(s, 0.27 + (c * 37 % 1) * 0.05);
          tuft(plants, x, z, 33, 0.8);
        } else if (c > 1 - wild * wild * 0.2) {
          let [x, z] = at(s, 0.8 + (c * 53 % 1) * 2.8);
          if (c * 91 % 1 < 0.5) x = joint(x); else z = joint(z);
          tuft(plants, x, z, 33, 0.65);
        }
        if (plants.length > 9) { sow(plants); plants = []; }
      }
      sow(plants);
      // Here and there a strip of turf by the curb
      if (roll(20) < (avenue ? 0.18 : 0.5)) {
        for (let k = 0, s = 13 + roll(22) * 9; k < 5 && s < length - 13; k++, s += 13 + roll(24 + k) * 12) {
          const long = 3.4 + roll(26 + k) * 2.6;
          if (![-0.42, -0.2, 0, 0.2, 0.42].every((t) => free(...at(s + t * long, 0.86), 0.62))) continue;
          put(KIND.turf, s, 0.86, TOP + 0.008, 1.05, long);
          const blades = [];
          for (let u = 0.14; u < long; u += 0.27) for (let v = 0.12; v < 0.98; v += 0.27) {
            const c = prand(a.x + s + u, a.z + v, 41);
            if (c > 0.86) continue;
            const [x, z] = at(s - long / 2 + u + (c - 0.4) * 0.2, 0.86 - 0.52 + v + (c * 17 % 1 - 0.5) * 0.18);
            tuft(blades, x, z, 42, 0.8);
          }
          sow(blades);
          planted.add(block);
        }
      }
    }
    // Along the walls
    if (green) for (const [x0, x1, z0, z1] of block.rects) {
      for (const [ax, az, bx, bz] of [[x0 - 0.05, z0, x0 - 0.05, z1], [x1 + 0.05, z0, x1 + 0.05, z1], [x0, z0 - 0.05, x1, z0 - 0.05], [x0, z1 + 0.05, x1, z1 + 0.05]]) {
        const length = Math.hypot(bx - ax, bz - az), plants = [];
        for (let s = 1; s < length - 1; s += 0.9) {
          const x = ax + (bx - ax) * s / length, z = az + (bz - az) * s / length;
          if (prand(x, z, 51) < 0.2 * prand(Math.floor(x / 8), Math.floor(z / 8), 52)) tuft(plants, x, z, 53, 0.75);
        }
        for (let k = 0; k < plants.length; k += 6) sow(plants.slice(k, k + 6));
      }
    }
  }
  return { iron, grass, bins, vents };
}

export { sidewalkFinds, KIND };
