import { Customer } from './customer.js';
import { DOORS } from './bus-stop-sites.js';

const OPENING = 1.7; // of the doors, per second
const EACH = 0.95, PACE = 1.45; // s between two people, m/s
const LONGEST = 24; // s
const SIDE = 1.3, BEFORE = 0.75, INSIDE = -0.6, FLOOR = 0.36; // m: half a bus; from its side to someone at the door, and inside; its floor

// People getting on at the front door of a bus and off at the rear one.
// place(along, out): [x, z] from the bus. off: how many get out. onAboard(person), onOff(person) as each has done so.
class BusExchange {
  constructor({ place, height, boarding, off, guests, onAboard = () => {}, onOff = () => {} }) {
    Object.assign(this, { place, height, off, guests, onAboard, onOff });
    this.boarding = boarding.map((person, i) => ({ person, leg: 0, wait: i * EACH }));
    this.leaving = [];
    this.open = this.age = this.due = 0;
    this.closing = this.done = false;
  }

  // Higher inside the bus than on the street
  ground = (owner, x, z) => {
    const y = this.height(x, z), [mx, mz] = this.place(0, 0), [ox, oz] = this.place(0, 1);
    const out = (x - mx) * (ox - mx) + (z - mz) * (oz - mz);
    return y + Math.max(0, FLOOR - y) * Math.max(0, Math.min(1, (SIDE + 0.4 - out) / 0.45));
  };

  forget(person) {
    const i = this.guests.indexOf(person);
    if (i >= 0) this.guests.splice(i, 1);
  }

  walk(list, dt, way, arrive) {
    for (const one of [...list]) {
      const { person } = one;
      if (person.fall) {
        list.splice(list.indexOf(one), 1);
        this.onOff(person, true);
        continue;
      }
      if ((one.wait -= dt) <= 0) {
        const [along, out] = way[one.leg], [x, z] = this.place(along, SIDE + out);
        person.ax = person.x;
        person.az = person.z;
        if (person.walkTo(dt, x, z, PACE)) one.leg++;
      }
      person.update(dt, this.ground);
      if (one.leg < way.length) continue;
      list.splice(list.indexOf(one), 1);
      arrive(person);
    }
  }

  update(dt) {
    this.age += dt;
    this.open = Math.max(0, Math.min(1, this.open + (this.closing ? -dt : dt) * OPENING));
    if (this.closing) {
      this.done = this.open === 0;
      return;
    }
    if (this.open < 1) {
      for (const { person } of this.boarding) person.update(dt, this.ground);
      return;
    }
    if (this.off > 0 && (this.due -= dt) < 0) {
      this.off--;
      this.due = EACH + Math.random() * 0.4;
      const [x, z] = this.place(DOORS[1], SIDE + INSIDE), [ox, oz] = this.place(DOORS[1], SIDE + 1);
      const person = new Customer({ x, z, facing: Math.atan2(ox - x, oz - z) });
      this.guests.push(person);
      this.leaving.push({ person, leg: 0, wait: 0 });
    }
    this.walk(this.boarding, dt, [[DOORS[0], BEFORE], [DOORS[0], INSIDE]], (person) => {
      this.forget(person);
      this.onAboard(person);
    });
    this.walk(this.leaving, dt, [[DOORS[1], BEFORE]], (person) => this.onOff(person, false));
    if ((!this.off && !this.boarding.length && !this.leaving.length) || this.age > LONGEST) this.close();
  }

  // Whoever is still outside stays there; returns those who wanted to get on
  close() {
    this.closing = true;
    for (const { person } of this.leaving.splice(0)) this.onOff(person, false);
    return this.boarding.splice(0).map(({ person }) => person);
  }
}

export { BusExchange };
