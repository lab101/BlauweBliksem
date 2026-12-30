import { Customer } from './customer.js';
import { BusExchange } from './bus-exchange.js';
import { besideKerb, beside } from './pull-over.js';

const NEAR = 190, GONE = 230, SHY = 65; // m from the player: people wait at stops, are gone again, and may appear
const SLOTS = [0.45, 1.3, 2.25, 3.2]; // m along: places to wait
const AHEAD = [15, 75], PATIENCE = 45; // m to a stop a bus pulls over for; s it tries
const LINE = 2.25, PACE = 1.35; // m from the kerb where people walk on; m/s
const STAY = 75; // m from the player at which someone who got off disappears
const REACH = 14, FRONT = 1.2, BEHIND = 0.65, OPEN_AT = 1.9; // m: of shop doors
const between = (a, b) => a + Math.random() * (b - a);

// People wait at the bus stops, the buses of the traffic pull over there, and people get on and off.
// buses: vehicles of traffic.js. shops: shop-doors.js. guests: people the street draws. doors: bus-doors.js
function createBusStops({ sites, buses, network, shops, guests, player, height, doors, onDoor = () => {} }) {
  const onEdge = new Map(), walkers = [];
  for (const site of sites) {
    Object.assign(site, { waiting: [], bus: null, seen: false });
    if (onEdge.has(site.edge)) onEdge.get(site.edge).push(site);
    else onEdge.set(site.edge, [site]);
    site.edge.busStop = true;
  }
  let was = { x: Infinity, z: 0 }, due = 0;

  const ground = (owner, x, z) => height(x, z);
  const far = (p) => Math.hypot(p.x - player.x, p.z - player.z);

  function forget(person) {
    const i = guests.indexOf(person);
    if (i >= 0) guests.splice(i, 1);
  }

  function fill(site) {
    const slots = SLOTS.filter(() => Math.random() < 0.72);
    for (const along of slots.length > 1 ? slots : SLOTS.slice(1, 3)) {
      const { x, z } = site.at(along + between(-0.15, 0.15), between(0.45, 0.72));
      const person = new Customer({ x, z, facing: site.yaw + Math.PI / 2 + between(-0.35, 0.9) });
      site.waiting.push(person);
      guests.push(person);
    }
  }

  function gather() {
    // At the start and after a jump to elsewhere, people stand there already
    const jumped = far(was) > 60;
    was = { x: player.x, z: player.z };
    for (const site of sites) {
      const away = far(site);
      if (away > GONE) {
        site.waiting.splice(0).forEach(forget);
        site.seen = false;
      } else if (away < NEAR && !site.seen && !site.bus && (jumped || away > SHY)) {
        site.seen = true;
        if (!site.waiting.length) fill(site);
      } else if (away > SHY * 1.6 && site.seen && !site.bus && !site.waiting.length) site.seen = false;
    }
  }

  // Where someone who got off goes: into a shop nearby, or on to the corner
  function onward(person, site) {
    const { edge: e } = site, s = (person.x - e.sx) * e.dx + (person.z - e.sz) * e.dz, way = [site.at(s - site.s + between(-1, 1), LINE + between(-0.3, 0.5))];
    const a = site.at(-32, 0), b = site.at(18, 0);
    const open = shops.along(a, b, REACH).filter((door) => {
      const x = door.x + door.nx * FRONT, z = door.z + door.nz * FRONT, along = (door.x - e.sx) * e.dx + (door.z - e.sz) * e.dz, k = site.at(along - site.s, LINE);
      return door.nx * e.rx + door.nz * e.rz < -0.9 && network.walkable(Math.min(x, k.x) - 0.3, Math.max(x, k.x) + 0.3, Math.min(z, k.z) - 0.3, Math.max(z, k.z) + 0.3);
    });
    const door = open[Math.floor(Math.random() * open.length)] ?? null;
    if (door) {
      const along = (door.x - e.sx) * e.dx + (door.z - e.sz) * e.dz - site.s;
      way.push(site.at(along, LINE), { x: door.x + door.nx * FRONT, z: door.z + door.nz * FRONT }, { x: door.x - door.nx * BEHIND, z: door.z - door.nz * BEHIND });
    } else way.push(site.at((Math.random() < 0.5 ? 6 - site.s : e.len - 4 - site.s), LINE));
    walkers.push({ person, way, door, leg: 0 });
  }

  function stroll(one, dt) {
    const { person, way, door } = one;
    if (!person.fall) {
      const goal = way[one.leg];
      const shut = door && one.leg === 3 && door.open < 0.7;
      if (door && one.leg > 1 && Math.hypot(person.x - door.x, person.z - door.z) < OPEN_AT) shops.hold(door);
      person.ax = person.x;
      person.az = person.z;
      if (goal && !shut && person.walkTo(dt, goal.x, goal.z, PACE)) one.leg++;
      person.update(dt, ground);
    }
    if (far(person) < STAY && !(door && one.leg === way.length)) return;
    forget(person);
    walkers.splice(walkers.indexOf(one), 1);
  }

  // A bus stands at a stop. place(along, out): from the bus; off: how many get out
  function serve(site, place, off, { room = 99, onAboard, onOff } = {}) {
    onDoor(true, site);
    return new BusExchange({
      place, height, off, guests, onAboard,
      boarding: site.waiting.splice(0, room),
      onOff(person, fell) {
        onward(person, site);
        if (!fell) onOff?.(person);
      }
    });
  }

  function look(v) {
    const last = v.edge.lanes.length - 1, here = onEdge.get(v.edge), next = v.move && onEdge.get(v.move.to);
    // Works towards the kerb lane in time
    v.kerb = Boolean(here?.some((site) => site !== v.lastStop && site.s - v.s > AHEAD[0]) || next);
    if (!here || v.conn || v.panic || v.lane !== last || Math.abs(v.dl) > 0.4 || far(v) > NEAR + 40) return;
    for (const site of here) {
      const ahead = site.s - v.s;
      if (ahead < AHEAD[0] || ahead > AHEAD[1] || site.bus || site === v.lastStop) continue;
      site.bus = v;
      v.delivery = { edge: v.edge, s: site.s, aside: besideKerb(network, v, site.s), site, wait: 0, exchange: null };
      return;
    }
  }

  function step(v, dt) {
    const d = v.delivery, { site } = d;
    d.wait += dt;
    const lost = v.edge !== d.edge || v.conn || (!d.exchange && (v.s > d.s + 3 || d.wait > PATIENCE));
    if (lost) site.waiting.push(...(d.exchange?.close() ?? []));
    else if (d.exchange) {
      d.exchange.update(dt);
      doors.show(v.x, height(v.x, v.z), v.z, v.yaw, d.exchange.open);
      if (d.exchange.closing && !d.shut) {
        d.shut = true;
        onDoor(false, site);
      }
    } else if (v.speed < 0.08 && d.s - v.s < 1.6) d.exchange = serve(site, (along, out) => beside(v, v.yaw, along, out), Math.floor(between(1, 4)));
    if (!lost && !d.exchange?.done) return;
    site.bus = v.delivery = null;
    v.lastStop = site;
  }

  function update(dt) {
    if ((due -= dt) < 0) {
      due = 0.5;
      gather();
    }
    for (const v of buses) {
      if (v.delivery) step(v, dt);
      else if (v.edge && (v.rest = (v.rest ?? Math.random()) - dt) < 0) {
        v.rest = 0.3;
        look(v);
      }
    }
    for (const site of sites) {
      for (let i = site.waiting.length - 1; i >= 0; i--) {
        const person = site.waiting[i];
        if (person.fall) {
          site.waiting.splice(i, 1);
          onward(person, site);
        } else person.update(dt, ground);
      }
    }
    for (const one of [...walkers]) stroll(one, dt);
  }

  return { sites, update, serve, fill, doors };
}

export { createBusStops };
