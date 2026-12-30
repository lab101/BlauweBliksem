import { PARKING_SITES } from './parking-sites.js';
import { prand } from './random.js';

const DEEP = 18, SPACE = 2.6, BAY = 5.1; // m: depth of a lot, width and depth of a parking space
const WALK = 4; // m of sidewalk in front of it
const GAP = 2; // spaces wide is the way in

// A point (u to the right, v into the lot) of a lot, in the city
const placeOf = ({ x, z, sin, cos }, u, v) => ({ x: x + u * cos + v * sin, z: z - u * sin + v * cos });

// The lots: { x, z, yaw, long, deep, bays, entry (its first space), door (u of the way in), spaces: [{ x, z, yaw, front }], booth }
// clear(x, z): whether nothing stands on the sidewalk there
function parkingLots(clear) {
  return PARKING_SITES.flatMap(([x, z, long, quarters]) => {
    const yaw = quarters * Math.PI / 2, lot = { x, z, yaw, long, deep: DEEP, sin: Math.round(Math.sin(yaw)), cos: Math.round(Math.cos(yaw)) };
    const bays = lot.bays = Math.floor((long - 1.2) / SPACE), left = (k) => (k - bays / 2) * SPACE;
    const doorAt = (k) => left(k) + GAP * SPACE / 2;
    const free = Array.from({ length: bays - GAP - 1 }, (_, k) => k + 1).filter((k) => [-2, -1, 0, 1, 2].every((side) => [0.5, 1.6, 2.7].every((out) => {
      const at = placeOf(lot, doorAt(k) + side, -DEEP / 2 - out);
      return clear(at.x, at.z);
    })));
    if (!free.length) return [];
    lot.entry = free[Math.floor(prand(x, z, 3) * free.length)];
    lot.door = doorAt(lot.entry);
    lot.booth = lot.entry + GAP < bays ? lot.entry + GAP : lot.entry - 1;
    lot.spaces = [];
    for (let k = 0; k < bays; k++) for (const front of [true, false]) {
      if (front && ((k >= lot.entry && k < lot.entry + GAP) || k === lot.booth)) continue;
      lot.spaces.push({ ...placeOf(lot, left(k) + SPACE / 2, (DEEP / 2 - 0.4 - BAY / 2) * (front ? -1 : 1)), yaw: yaw + (front ? Math.PI : 0), front });
    }
    lot.boothAt = left(lot.booth) + SPACE / 2;
    return [lot];
  });
}

// Whether (x, z) is in a lot or on the way into one, or closer than `edge`
function inParking(lots, x, z, edge = 0) {
  return lots.some((lot) => {
    const dx = x - lot.x, dz = z - lot.z;
    if (Math.abs(dx) > 24 + edge || Math.abs(dz) > 24 + edge) return false;
    const u = dx * lot.cos - dz * lot.sin, v = dx * lot.sin + dz * lot.cos;
    return (Math.abs(u) < lot.long / 2 + edge && Math.abs(v) < DEEP / 2 + edge) || (Math.abs(u - lot.door) < SPACE + edge && v < 0 && v > -DEEP / 2 - WALK - edge);
  });
}

export { parkingLots, inParking, placeOf, SPACE, BAY, WALK, GAP, DEEP };
