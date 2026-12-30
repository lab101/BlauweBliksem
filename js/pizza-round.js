import { Customer } from './customer.js';
import { pizzaPay } from './cash.js';

const ROUND = [140, 620], APART = 110; // m from the store, and between customers
const ARRIVE = 6.5; // m
const SLOW = 4.5; // m/s
const EACH = 0.42, FLIGHT = 0.45; // s
const GONE = 90;

// Fetch pizzas at a store and bring them to the people who ordered.
// load(): how many pizzas go along. throwBox(from, to, seconds, done): a pizza box flies between two places given as functions
function createPizzaRound({ scooter, stops, stores, people, stack, groundAt, load = () => 3, throwBox, onLoad, onReady, onPay }) {
  const customers = [], served = [];
  let state = 'fetch', store = null, age = 0, thrown = 0, carried = 0, room = 0;

  const ground = (owner, x, z) => groundAt(x, z);
  const far = (p) => Math.hypot(p.x - scooter.position.x, p.z - scooter.position.z);
  const trunk = () => ({ x: scooter.position.x - Math.sin(scooter.heading) * 0.74, y: scooter.position.y + 1.4 + carried * 0.075, z: scooter.position.z - Math.cos(scooter.heading) * 0.74 });

  function take() {
    const { x, z } = store;
    for (let i = 0; i < room; i++) {
      const taken = customers.map((c) => c.stop);
      const stop = stops.pick({ x, z }, ...ROUND, taken, APART) || stops.pick({ x, z }, 60, 3000, taken, 30);
      const customer = new Customer(stop);
      customer.metres = Math.hypot(stop.x - x, stop.z - z);
      customers.push(customer);
      people.push(customer);
    }
    state = 'deliver';
    onReady(room);
  }

  function hand(customer) {
    const at = () => ({ x: customer.x, y: groundAt(customer.x, customer.z) + 2.12 * customer.rig.s, z: customer.z });
    customers.splice(customers.indexOf(customer), 1);
    served.push(customer);
    throwBox(trunk(), at, FLIGHT, () => {
      customer.box = at;
      onPay(pizzaPay(customer.metres), customer.x, at().y, customer.z);
      if (!customers.length) state = 'fetch';
    });
    carried--;
    [state, age] = ['hand', 0];
  }

  const steps = {
    fetch(dt, drives) {
      store = stores.nearest(scooter.position);
      if (drives && Math.abs(scooter.speed) < SLOW && far(store.lane) < ARRIVE) [state, age, thrown, room] = ['load', 0, 0, load()];
    },
    load() {
      if (thrown < room && age > thrown * EACH) {
        thrown++;
        throwBox(store.counter, trunk, FLIGHT, () => {
          carried++;
          onLoad(carried);
          if (carried === room) take();
        });
      }
    },
    deliver(dt, drives) {
      if (!drives || Math.abs(scooter.speed) > SLOW) return;
      const near = customers.find((c) => c.hails && far(c.stop.lane) < ARRIVE);
      if (near) hand(near);
    },
    hand() {
      if (age > FLIGHT + 0.35) state = customers.length ? 'deliver' : 'fetch';
    }
  };

  function update(dt, shown, drives) {
    if (shown) {
      age += dt;
      steps[state](dt, drives);
    }
    stack.children.forEach((box, i) => { box.visible = i < carried; });
    for (const c of customers) {
      c.shown = shown;
      if (shown) c.update(dt, ground, { wave: far(c) < 260 });
    }
    for (const c of [...served]) {
      c.update(dt, ground, { hold: true });
      if (far(c) > GONE) {
        served.splice(served.indexOf(c), 1);
        people.splice(people.indexOf(c), 1);
      }
    }
  }

  function reset() {
    for (const c of [...customers, ...served]) people.splice(people.indexOf(c), 1);
    customers.length = served.length = carried = 0;
    state = 'fetch';
  }

  return {
    update, reset, customers,
    get holds() { return state === 'load' || state === 'hand'; },
    get store() { return state === 'fetch' || state === 'load' ? store : null; },
    // Boxes in people's hands
    get held() { return served.filter((c) => c.box && !c.fall).map((c) => ({ ...c.box(), heading: c.heading })); }
  };
}

export { createPizzaRound };
