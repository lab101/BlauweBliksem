import { Customer } from './customer.js';
import { taxiFare } from './cash.js';

const WAITING = 5, AROUND = [45, 230], GONE = 270; // people waving, m from the taxi
const RIDE = [320, 850]; // m to the drop-off
const REACH = 9.5, ARRIVE = 6.5; // m
const SLOW = 4.5; // m/s
const SEAT = { side: 0.4, up: 0.6, along: -0.78 }, STEP = { side: 1.5, along: -0.95 }; // places in and next to the taxi
const SIT = 0.55, LONGEST = 7; // s

// People wave for the taxi, get in, and pay when they are let out at the drop-off.
// taxi: the car entity. people: the list the street draws. onPay(amount, x, y, z), onDoor(open), onAboard(),
// onSeat(customer): who sits in the back now, or null
function createTaxiRides({ taxi, stops, people, doors, groundAt, onPay, onDoor, onAboard, onSeat }) {
  const waiting = [], leaving = [];
  let state = 'free', passenger = null, target = null, side = -1, age = 0, due = 0, walked = false, stand = null, metres = 0;

  const ground = (owner, x, z) => groundAt(x, z);
  // A place from the taxi in the world: along to the front, out to `side`
  function at({ side: out, along }) {
    const { x, z } = taxi.position, sin = Math.sin(taxi.heading), cos = Math.cos(taxi.heading);
    return { x: x + sin * along + cos * out * side, z: z + cos * along - sin * out * side };
  }
  const sideOf = ({ x, z }) => ((x - taxi.position.x) * Math.cos(taxi.heading) - (z - taxi.position.z) * Math.sin(taxi.heading) > 0 ? 1 : -1);
  const far = (p) => Math.hypot(p.x - taxi.position.x, p.z - taxi.position.z);

  function forget(list, person) {
    list.splice(list.indexOf(person), 1);
    people.splice(people.indexOf(person), 1);
  }

  function gather() {
    for (const c of [...waiting]) if (Math.hypot(c.stop.x - taxi.position.x, c.stop.z - taxi.position.z) > GONE) forget(waiting, c);
    if (state !== 'free' || waiting.length >= WAITING) return;
    const stop = stops.pick(taxi.position, AROUND[0], AROUND[1], waiting.map((c) => c.stop), 40);
    if (!stop) return;
    const customer = new Customer(stop);
    waiting.push(customer);
    people.push(customer);
  }

  function door(open) {
    doors.set(side, open);
    onDoor(open);
  }

  // On the seat, or on the way between standing next to the taxi and sitting in it (sat 0-1)
  function seat(sat) {
    const { x, z } = at(SEAT);
    passenger.rig.sit(x, taxi.position.y + SEAT.up, z, taxi.heading);
    if (sat < 1) passenger.rig.blendPose(stand, 1 - sat * sat * (3 - 2 * sat));
    passenger.x = x;
    passenger.z = z;
  }

  function board(customer) {
    passenger = customer;
    waiting.splice(waiting.indexOf(customer), 1);
    passenger.solid = false;
    side = sideOf(customer);
    [state, age, walked] = ['walk', 0, false];
    door(true);
  }

  function aboard() {
    passenger.shown = false;
    onSeat(passenger);
    if (people.includes(passenger)) people.splice(people.indexOf(passenger), 1);
    target = stops.pick(taxi.position, ...RIDE) || stops.pick(taxi.position, 80, 3000);
    metres = far(target);
    state = 'ride';
    door(false);
    onAboard();
  }

  function pay() {
    onPay(taxiFare(metres), target.x, groundAt(target.x, target.z) + 1.5, target.z);
  }

  function letOut() {
    side = sideOf(target);
    onSeat(null);
    [state, age] = ['out', 0];
    door(true);
    const { x, z } = at(STEP);
    passenger.rig.reset(x, z, taxi.heading + side * Math.PI / 2, ground, passenger);
    stand = passenger.rig.pose.slice();
    seat(1);
    passenger.shown = true;
    people.push(passenger);
  }

  // Next to the taxi, on the way to the pavement
  function released() {
    const { x, z } = at(STEP);
    Object.assign(passenger, { x, z, heading: taxi.heading + side * Math.PI / 2, stop: target, ax: target.x, az: target.z, waves: 5 });
    passenger.rig.reset(x, z, passenger.heading, ground, passenger);
    leaving.push(passenger);
    pay();
    passenger = target = null;
    state = 'closing';
    age = 0;
  }

  const steps = {
    free(dt, drives) {
      if (!drives || Math.abs(taxi.speed) > SLOW) return;
      const near = waiting.filter((c) => c.hails && far(c) < REACH).sort((a, b) => far(a) - far(b))[0];
      if (near) board(near);
    },
    walk(dt) {
      const { x, z } = at(STEP);
      if (passenger.fall && age < LONGEST) return;
      if ((passenger.walkTo(dt, x, z) || age > LONGEST) && doors.isOpen(side)) {
        passenger.fall = null;
        stand = passenger.rig.pose.slice();
        [state, age] = ['in', 0];
      }
    },
    in() {
      seat(Math.min(1, age / SIT));
      if (age >= SIT) aboard();
    },
    ride(dt, drives) {
      if (drives && Math.abs(taxi.speed) < SLOW && far(target.lane) < ARRIVE) letOut();
    },
    out() {
      if (!doors.isOpen(side)) seat(1);
      else {
        walked ||= age;
        seat(Math.max(0, 1 - (age - walked) / SIT));
        if (age - walked >= SIT) {
          walked = false;
          released();
        }
      }
    },
    closing() {
      if (age > 0.7 && doors.isOpen(side)) door(false);
      if (age > 0.9) state = 'free';
    }
  };

  // shown: the player has the taxi. drives: and sits in it, on the road.
  function update(dt, shown, drives) {
    doors.update(dt);
    if (shown) {
      if ((due -= dt) < 0) {
        due = 0.4;
        gather();
      }
      age += dt;
      steps[state](dt, drives);
    }
    for (const c of waiting) {
      c.shown = shown;
      if (shown) c.update(dt, ground, { wave: state === 'free' });
    }
    if (passenger && state === 'walk') passenger.update(dt, ground);
    for (const c of [...leaving]) {
      const there = c.walkTo(dt, c.stop.x, c.stop.z, 1.5);
      if (there) {
        c.heading = c.stop.facing;
        c.waves -= dt;
        c.solid = true;
      }
      c.update(dt, ground, { wave: there && c.waves > 0 });
      if (c.waves <= 0 && far(c) > 80 || far(c) > GONE) forget(leaving, c);
    }
  }

  function reset() {
    for (const list of [waiting, leaving]) for (const c of [...list]) forget(list, c);
    if (passenger && people.includes(passenger)) people.splice(people.indexOf(passenger), 1);
    passenger = target = null;
    onSeat(null);
    state = 'free';
    walked = false;
    doors.set(1, false);
  }

  return {
    update, reset, waiting,
    // The taxi waits while someone gets in or out
    get holds() { return ['walk', 'in', 'out', 'closing'].includes(state); },
    get target() { return state === 'ride' || state === 'out' ? target : null; },
    get hailing() { return state === 'free' ? waiting.filter((c) => c.hails) : []; }
  };
}

export { createTaxiRides };
