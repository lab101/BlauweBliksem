import { beside } from './pull-over.js';
import { busFare } from './cash.js';

const ARRIVE = 6.5, SLOW = 4.5; // m; m/s
const NEXT = [110, 1100]; // m to the next stop
const SEATS = 24;
const LEAVES = 0.45; // chance that a passenger gets off at a stop

// Drive the bus from stop to stop: people get on, and pay when they get off.
// bus: the car entity. stops: bus-stops.js. onPay(amount, x, y, z), onDoor(open), onRiders(count, seats), onLeave(passengers), onWrongWay()
function createBusJob({ bus, stops, onPay, onDoor, onAboard, onRiders, onLeave, onWrongWay }) {
  const riders = [];
  let target = null, last = null, exchange = null, metres = 0, told = false;

  const far = (p) => Math.hypot(p.x - bus.position.x, p.z - bus.position.z);

  // The nearest stop, rather one ahead than one behind
  function choose() {
    const sin = Math.sin(bus.heading), cos = Math.cos(bus.heading);
    let best = null, least = Infinity;
    for (const site of stops.sites) {
      const away = far(site.lane), min = last ? NEXT[0] : 40;
      if (site === last || away < min || away > NEXT[1]) continue;
      const ahead = ((site.lane.x - bus.position.x) * sin + (site.lane.z - bus.position.z) * cos) / away;
      const along = site.edge.dx * sin + site.edge.dz * cos;
      const cost = away * (ahead > 0.6 ? 1 : ahead > 0 ? 1.8 : 3) * (along > 0.5 ? 1 : 1.5);
      if (cost < least) [best, least] = [site, cost];
    }
    return best ?? stops.sites.filter((site) => site !== last).sort((a, b) => far(a.lane) - far(b.lane))[0] ?? null;
  }

  function arrive() {
    const site = target, turn = Math.cos(bus.heading - site.yaw);
    if (turn < 0.6) {
      if (!told) onWrongWay();
      told = true;
      return;
    }
    if (last) metres += Math.hypot(last.x - site.x, last.z - site.z);
    if (!site.waiting.length) stops.fill(site);
    const leaving = riders.filter((r) => Math.random() < LEAVES || riders.length > SEATS - 4);
    if (riders.length && !leaving.length) leaving.push(riders[0]);
    for (const r of leaving) riders.splice(riders.indexOf(r), 1);
    onRiders(riders.length, SEATS);
    const place = (along, out) => beside(bus.position, bus.heading, along, out);
    exchange = stops.serve(site, place, leaving.length, {
      room: SEATS - riders.length,
      onAboard() {
        riders.push({ from: metres });
        onAboard();
        onRiders(riders.length, SEATS);
      },
      onOff(person) {
        const { from } = leaving.shift();
        onPay(busFare(metres - from), person.x, bus.position.y + 1.5, person.z);
      }
    });
    onDoor(true);
  }

  function depart() {
    last = target;
    exchange = null;
    target = choose();
    onLeave(riders.length);
  }

  // shown: the player has the bus. drives: and sits in it, on the road.
  function update(dt, shown, drives) {
    if (!shown) {
      if (exchange) {
        target.waiting.push(...exchange.close());
        exchange = null;
      }
      target = null;
      return;
    }
    if (exchange) {
      const { closing } = exchange;
      exchange.update(dt);
      stops.doors.show(bus.position.x, bus.position.y, bus.position.z, bus.heading, exchange.open);
      if (exchange.closing && !closing) onDoor(false);
      if (exchange.done) depart();
      return;
    }
    if (!target || far(target.lane) > NEXT[1] * 1.5) target = choose();
    if (!target) return;
    if (far(target.lane) > 40) told = false;
    if (drives && Math.abs(bus.speed) < SLOW && far(target.lane) < ARRIVE && !target.bus) arrive();
  }

  function reset() {
    onRiders(0, SEATS);
    if (exchange) target.waiting.push(...exchange.close());
    riders.length = 0;
    target = last = exchange = null;
    metres = 0;
  }

  return {
    update, reset,
    // The bus waits while people get on and off
    get holds() { return Boolean(exchange); },
    get target() { return target; },
    get riders() { return riders.length; }
  };
}

export { createBusJob };
