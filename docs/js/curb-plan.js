import { foodArea } from './food-areas.js';
import { BARS, EATERIES } from './sidewalk-models.js';
import { SHOP_KINDS, kindOf } from './shop-kinds.js';
import { prand } from './random.js';

// What stands along the curbs: parked cars, rows of motorbikes, and in the food areas decks with tables
const PASS = 1.3; // m kept free from the middle of a lane
const CAR = { long: 6.1, wide: 2.15 }, BIKES = { long: 6.6, wide: 2.1 }, DECK = { long: 6.8, wide: 2.15, room: 8.6 };
const END = 13; // m kept free at the ends of a street
const PARKING = 0.3; // share of the wide enough streets
const LOT = 6; // cars that come and go together
const DOOR = 15; // m from a deck to the door of its restaurant

// edges: of road-network.js. height(x, z): of the ground. clear(x, z): road. free(x, z, r): nothing stands on the
// pavement. taken(x, z): a bus stop, a way in or a hydrant is there. doors: of shop-doors.js
function curbPlan({ edges, height, clear, free, taken, doors }) {
  const plan = { decks: [], lots: [], spaces: [], rows: [], meters: [], signs: [], gaps: [] };
  for (const e of edges) {
    if (e.len < 2 * END + 12 || (e.axis === 'ave' && e.lanes.length >= 4 && e.lanes[0] < 0)) continue;
    const middle = [e.sx + e.dx * e.len / 2, e.sz + e.dz * e.len / 2], food = foodArea(...middle, 4), luck = prand(Math.round(middle[0]), Math.round(middle[1]), 5);
    if (!food && luck > PARKING) continue;
    for (const side of [1, -1]) {
      const lane = Math.max(...e.lanes.map((o) => o * side));
      if (lane < -0.5 || (side < 0 && e.lanes.every((o) => o > 0.1))) continue;
      const half = kerbOf(e, side);
      if (half) line(e, side, half, half - lane - PASS, food);
    }
  }

  // How far from the middle of the street its curb really is
  function kerbOf(e, side) {
    const found = [0.3, 0.5, 0.7].map((part) => {
      for (let out = e.half - 1.6; out < e.half + 0.8; out += 0.05) {
        if (height(e.sx + e.dx * e.len * part + e.rx * side * out, e.sz + e.dz * e.len * part + e.rz * side * out) > 0.1) return out;
      }
      return 0;
    }).sort((a, b) => a - b);
    return found[1];
  }

  function line(e, side, half, room, food) {
    const at = (s, out) => ({ x: e.sx + e.dx * s + e.rx * side * (half + out), z: e.sz + e.dz * s + e.rz * side * (half + out) });
    const roll = (s, n) => { const { x, z } = at(s, 0); return prand(Math.round(x * 2), Math.round(z * 2), n); };
    const open = (s, long, wide) => {
      for (let a = -long / 2; a <= long / 2 + 0.01; a += long / 4) {
        const kerb = at(s + a, 0.5), road = at(s + a, -wide + 0.1), near = at(s + a, -0.45), beside = at(s + a, 0);
        if (Math.abs(height(kerb.x, kerb.z) - 0.22) > 0.05 || Math.abs(height(road.x, road.z)) > 0.03 || Math.abs(height(near.x, near.z)) > 0.03) return false;
        if (!clear(road.x, road.z) || !clear(near.x, near.z) || taken(beside.x, beside.z)) return false;
      }
      return true;
    };
    const nx = -e.rx * side, nz = -e.rz * side, yaw = Math.atan2(e.dx, e.dz), out = Math.atan2(nx, nz);
    let lot = null, run = [], last = -99;
    const stop = () => {
      if (run.length) mark(run);
      run = [];
      lot = null;
    };
    // A sign at the start of a row, and a meter for every two spaces
    const mark = (row) => {
      row.forEach(({ s }, i) => {
        const { x, z } = at(s + CAR.long / 2 - 0.3, 0.38);
        if (i % 2 === 0 && free(x, z, 0.25)) plan.meters.push({ x, z, yaw: out });
      });
      sign(row[0].s - CAR.long / 2 - 0.2, 0);
      if (side < 0 || e.lanes.length < 2 || e.lanes[0] > 0) return;
      for (let i = 0; i + 3 < row.length; i++) {
        if (row[i].full) continue;
        // Four empty ones in a row: room to pull in and out
        if ([1, 2, 3].every((k) => !row[i + k].full)) { plan.gaps.push({ edge: e, s: row[i + 2].s, aside: half - 1.2 - e.lanes.at(-1) }); break; }
      }
    };
    const sign = (s, look) => {
      const { x, z } = at(s, 0.42);
      if (free(x, z, 0.2)) plan.signs.push({ x, z, yaw, look });
    };

    for (let s = END; s < e.len - END;) {
      const what = roll(s, 11);
      if (food && what < 0.62 && room >= DECK.wide && s + DECK.room < e.len - END && open(s + DECK.room / 2, DECK.long + 0.6, DECK.wide)) {
        const middle = s + DECK.room / 2, shop = eatery(at(middle, 0), nx, nz);
        if (shop) {
          stop();
          const { x, z } = at(middle, 0);
          plan.decks.push({ x, z, nx, nz, yaw: out, dx: e.dx, dz: e.dz, ...shop, look: Math.floor(roll(s, 12) * 3) });
          s += DECK.room;
          continue;
        }
      }
      if (what > 0.9 && s - last > 45 && room >= BIKES.wide && s + BIKES.long < e.len - END && open(s + BIKES.long / 2, BIKES.long, BIKES.wide)) {
        stop();
        last = s;
        const row = { ...at(s + BIKES.long / 2, -1.05), yaw, out, nx, nz, dx: e.dx, dz: e.dz, long: BIKES.long, bikes: [] };
        for (let a = 0.75; a < BIKES.long - 0.4; a += 1.05) if (roll(s + a, 13) < 0.8) row.bikes.push({ ...at(s + a, -1.05), look: roll(s + a, 14), turn: (roll(s + a, 15) - 0.5) * 0.12 });
        plan.rows.push(row);
        sign(s - 0.1, 1);
        s += BIKES.long + 0.5;
        continue;
      }
      if (s + CAR.long < e.len - END && room >= CAR.wide && open(s + CAR.long / 2, CAR.long, CAR.wide)) {
        const middle = s + CAR.long / 2, { x, z } = at(middle, -1.12);
        const empty = roll(Math.floor(s / 26) * 26, 16) < 0.24, full = !empty && roll(s, 17) < 0.8;
        const space = { x, z, yaw, s: middle, full, street: true, e, side, half };
        plan.spaces.push(space);
        run.push(space);
        if (full) {
          if (!lot || lot.spaces.length >= LOT) plan.lots.push(lot = { x, z, street: true, spaces: [] });
          lot.spaces.push(space);
        }
        s += CAR.long;
        continue;
      }
      stop();
      s += 1.5;
    }
    stop();
  }

  function eatery({ x, z }, nx, nz) {
    let best = null, near = DOOR;
    for (const door of doors.along({ x, z }, { x, z }, DOOR)) {
      const name = SHOP_KINDS[kindOf(door.shop.namePick)].name, dx = door.x - x, dz = door.z - z, along = Math.abs(dx * nz - dz * nx), far = -(dx * nx + dz * nz);
      if (door.nx * nx + door.nz * nz < 0.9 || far < 1.5 || far > 11 || along > near || ![...EATERIES, ...BARS].includes(name)) continue;
      near = along;
      best = { door, name };
    }
    return best;
  }

  // Middle of each lot
  for (const lot of plan.lots) for (const k of ['x', 'z']) lot[k] = lot.spaces.reduce((sum, space) => sum + space[k], 0) / lot.spaces.length;
  return plan;
}

export { curbPlan, CAR, BIKES, DECK };
