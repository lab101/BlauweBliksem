import { Customer } from './customer.js';
import { DOORWAY, PLUM } from './parcel-van-model.js';
import { besideKerb, beside as besideOf } from './pull-over.js';

// The rounds of the parcel vans: one pulls over by a shop with its hazard lights on, its driver takes a parcel in,
// comes back and drives on.
const NEAR = 240; // m from the player within which vans stop
const AHEAD = [22, 65]; // m from a van to the shop it picks
const REACH = 15, ROOM = 13, QUEUE = 34; // m from the kerb line to a door; from a stop to the end of its street, and to its start, for those who wait behind
const REST = [22, 45], INSIDE = [2.5, 5]; // s between two stops, and in the shop
const PACE = 1.7, OPEN_AT = 1.9; // m/s; m from the door when it opens
const FRONT = 1.2, BEHIND = 0.65; // m before the door and behind it
const LOST = 45; // s a driver without a van stays
const between = ([a, b]) => a + Math.random() * (b - a);

const DRIVER = { look: { top: 1, bottom: 2, topHex: PLUM, legsHex: 0x2a2a30, accentHex: 0xff8a3c, pattern: 0, sneaker: true }, wear: ['cap', 'parcel'] };

// vans: vehicles of traffic.js. guests: people the street draws
function createParcelRounds({ vans, doors, network, guests, player, ground }) {
  const known = new WeakMap(), stranded = [];

  // Shops with a door on the kerb side of a road, by where they are along it
  function spotsOn(e) {
    let list = known.get(e);
    if (list) return list;
    list = [];
    known.set(e, list);
    if (e.lanes.length < 2 || e.len < ROOM + QUEUE + 6) return list;
    const end = { x: e.sx + e.dx * e.len, z: e.sz + e.dz * e.len };
    for (const door of doors.along({ x: e.sx, z: e.sz }, end, e.half + REACH)) {
      const dx = door.x - e.sx, dz = door.z - e.sz, s = dx * e.dx + dz * e.dz, out = dx * e.rx + dz * e.rz - e.half;
      if (s < QUEUE || s > e.len - ROOM || out < FRONT + 0.6 || out > REACH || door.nx * e.rx + door.nz * e.rz > -0.9) continue;
      if (network.curbTaken?.(e.sx + e.dx * s + e.rx * (e.half - 0.9), e.sz + e.dz * s + e.rz * (e.half - 0.9), 3.4)) continue;
      const kx = door.x - e.rx * (out - 0.6), kz = door.z - e.rz * (out - 0.6), fx = door.x + door.nx * 0.6, fz = door.z + door.nz * 0.6;
      if (!network.walkable(Math.min(kx, fx) - 0.3, Math.max(kx, fx) + 0.3, Math.min(kz, fz) - 0.3, Math.max(kz, fz) + 0.3)) continue;
      list.push({ s: s - DOORWAY.z, door });
    }
    return list;
  }

  function look(v) {
    if (v.conn || v.panic || v.lane !== v.edge.lanes.length - 1 || Math.abs(v.dl) > 0.4 || Math.hypot(v.x - player.x, v.z - player.z) > NEAR) return;
    for (const { s, door } of spotsOn(v.edge)) {
      const ahead = s - v.s;
      if (ahead < AHEAD[0] || ahead > AHEAD[1] || vans.some((o) => o.delivery?.door === door) || v.lastDoor === door) continue;
      v.delivery = { edge: v.edge, s, aside: besideKerb(network, v, s), door, phase: 'drive', wait: 0, driver: null, leg: 0 };
      return;
    }
  }

  const beside = (v, along, out) => besideOf(v, v.yaw, along, out);

  function getOut(v) {
    const [x, z] = beside(v, DOORWAY.z, 0.45), driver = new Customer({ x, z, facing: v.yaw - Math.PI / 2 }, Math.random, DRIVER);
    driver.carries = true;
    guests.push(driver);
    v.delivery.driver = driver;
  }

  function forget(driver) {
    const i = guests.indexOf(driver);
    if (i >= 0) guests.splice(i, 1);
  }

  // The floor of the van is higher than the street
  const floorOf = (v) => (owner, x, z) => {
    const y = ground(x, z), out = Math.abs((x - v.x) * Math.cos(v.yaw) - (z - v.z) * Math.sin(v.yaw)), along = Math.abs((x - v.x) * Math.sin(v.yaw) + (z - v.z) * Math.cos(v.yaw));
    return along > v.half ? y : y + Math.max(0, DOORWAY.step - y) * Math.max(0, Math.min(1, (1.4 - out) / 0.45));
  };

  function walk(v, dt) {
    const d = v.delivery, { driver, door } = d;
    if (driver.fall) return;
    const at = [door.x + door.nx * FRONT, door.z + door.nz * FRONT], inside = [door.x - door.nx * BEHIND, door.z - door.nz * BEHIND];
    const outside = beside(v, DOORWAY.z, 1.75), seat = beside(v, DOORWAY.z, 0.45);
    const way = d.phase === 'bring' ? [outside, at, inside] : [at, outside, seat], [x, z] = way[d.leg];
    if (Math.hypot(driver.x - door.x, driver.z - door.z) < OPEN_AT) doors.hold(door);
    const shut = (d.phase === 'bring' ? d.leg === 2 : d.leg === 0) && door.open < 0.7;
    if (!shut && driver.walkTo(dt, x, z, PACE)) d.leg++;
    driver.ax = driver.x;
    driver.az = driver.z;
    driver.update(dt, floorOf(v));
    if (d.leg < 3) return;
    if (d.phase === 'bring') {
      Object.assign(d, { phase: 'inside', leg: 0, wait: between(INSIDE) });
      driver.shown = driver.carries = false;
    } else {
      forget(driver);
      Object.assign(d, { phase: 'go', driver: null, wait: 1 });
    }
  }

  function step(v, dt) {
    const d = v.delivery;
    // Blown up, or on its way in another street
    if (v.edge !== d.edge || v.conn) {
      if (d.driver) stranded.push({ driver: d.driver, left: LOST });
      if (d.driver) d.driver.shown = true;
      v.delivery = null;
      return;
    }
    d.wait -= dt;
    if (d.phase === 'drive') {
      if (v.s > d.s + 3) v.delivery = null;
      else if (v.speed < 0.08 && d.s - v.s < 1.6) Object.assign(d, { phase: 'halt', wait: 1.2 });
    } else if (d.phase === 'halt' && d.wait <= 0) {
      getOut(v);
      Object.assign(d, { phase: 'bring', leg: 0 });
    } else if (d.phase === 'bring' || d.phase === 'back') walk(v, dt);
    else if (d.phase === 'inside' && d.wait <= 0) {
      d.phase = 'back';
      d.driver.shown = true;
      d.driver.rig.placed = false;
    } else if (d.phase === 'go' && d.wait <= 0) {
      v.lastDoor = d.door;
      v.delivery = null;
      v.rest = between(REST);
    }
  }

  function update(dt) {
    for (const v of vans) {
      if (v.delivery?.turns || v.yard) continue; // (at the depot, see depot-visits.js)
      if (v.delivery) step(v, dt);
      else if (v.edge && (v.rest = (v.rest ?? Math.random() * 8) - dt) < 0) {
        v.rest = 0.4;
        look(v);
      }
    }
    for (const one of [...stranded]) {
      one.left -= dt;
      if (!one.driver.fall) one.driver.update(dt, (owner, x, z) => ground(x, z), { hold: one.left > LOST - 12 });
      if (one.left > 0 && Math.hypot(one.driver.x - player.x, one.driver.z - player.z) < 150) continue;
      forget(one.driver);
      stranded.splice(stranded.indexOf(one), 1);
    }
  }

  return { update };
}

export { createParcelRounds };
