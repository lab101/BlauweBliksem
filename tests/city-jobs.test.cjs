const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const test = require('node:test');
const { loadModule } = require('./helpers/module.cjs');

const load = (file, imports = {}) => loadModule(readFileSync(join(__dirname, '../js', file), 'utf8'), { imports });
const cashModule = load('cash.js');
const { Cash, taxiFare, pizzaPay } = cashModule;
const { KerbStops } = load('kerb-stops.js');

const memory = (start = {}) => ({ getItem: (key) => start[key] ?? null, setItem: (key, value) => { start[key] = value; } });
const road = { sx: 0, sz: 0, dx: 0, dz: 1, rx: -1, rz: 0, len: 900, half: 6, lanes: [1.6], moves: [1] };
const world = { ground: (x) => (Math.abs(x) > 6 ? 0.22 : 0), colliders: () => [], contact: () => false };

test('cash is kept between games and ignores a broken memory', () => {
  const storage = memory();
  const cash = new Cash(storage);
  cash.add(taxiFare(500));
  cash.add(pizzaPay(400));
  assert.equal(cash.amount, 25 + 18);
  assert.equal(new Cash(storage).amount, 43);
  assert.equal(new Cash(memory({ 'blauwe-bliksem-cash': '{oops' })).amount, 0);
});

test('people wait on the pavement, facing the road, apart from each other', () => {
  const stops = new KerbStops([road], world);
  const taken = [];
  for (let i = 0; i < 4; i++) taken.push(stops.pick({ x: 0, z: 300 }, 45, 260, taken, 40));
  for (const stop of taken) {
    assert.ok(stop.x < -6 && stop.x > -8);
    assert.ok(Math.abs(Math.sin(stop.facing) - 1) < 1e-9, 'looks at the road');
    const far = Math.hypot(stop.x, stop.z - 300);
    assert.ok(far >= 45 && far <= 260);
    assert.ok(taken.every((other) => other === stop || Math.hypot(other.x - stop.x, other.z - stop.z) >= 40));
  }
  const blocked = new KerbStops([road], { ...world, colliders: () => [1], contact: () => true });
  assert.equal(blocked.pick({ x: 0, z: 300 }, 45, 260), null);
});

class Customer {
  constructor(stop) {
    Object.assign(this, { stop, x: stop.x, z: stop.z, heading: 0, shown: true, solid: true, fall: null, phase: 0, arms: [0, 0] });
    this.rig = { s: 1, pose: new Float32Array(4), sit() {}, blendPose() {}, reset() {} };
  }

  get hails() { return this.shown && !this.fall; }

  walkTo(dt, x, z) {
    const dx = x - this.x, dz = z - this.z, far = Math.hypot(dx, dz), step = Math.min(far, 2.5 * dt);
    if (far > 0) { this.x += dx / far * step; this.z += dz / far * step; }
    return far - step < 0.05;
  }

  update() {}
}

function doors() {
  let open = null, wide = 0;
  return { set(side, now) { open = now ? side : null; }, isOpen: () => wide > 0.85, update(dt) { wide = Math.max(0, Math.min(1, wide + (open === null ? -4 : 3) * dt)); }, get shut() { return wide === 0; } };
}

const imports = { './customer.js': { Customer }, './cash.js': cashModule };
const carAt = (x, z) => ({ position: { x, y: 0, z }, heading: 0, speed: 0 });
const play = (job, seconds, shown = true, drives = true) => { for (let i = 0; i < seconds * 30; i++) job.update(1 / 30, shown, drives); };

test('a taxi ride: someone gets in, is let out at the drop-off and pays', () => {
  const { createTaxiRides } = load('taxi-rides.js', imports);
  const taxi = carAt(-1.6, 400), people = [], paid = [], door = doors();
  taxi.speed = 12;
  const seats = [];
  const rides = createTaxiRides({ taxi, stops: new KerbStops([road], world), people, doors: door, groundAt: world.ground, onPay: (amount) => paid.push(amount), onDoor() {}, onAboard() {}, onSeat: (who) => seats.push(Boolean(who)) });
  play(rides, 4);
  assert.ok(rides.hailing.length >= 3);
  taxi.position.z = rides.hailing[0].z;
  play(rides, 1);
  assert.equal(rides.holds, false, 'driving past picks up nobody');
  taxi.speed = 0;
  play(rides, 0.2);
  assert.equal(rides.holds, true);
  play(rides, 6);
  assert.equal(rides.holds, false);
  assert.deepEqual([rides.hailing.length, door.shut], [0, true]);
  const { target } = rides;
  assert.ok(target);
  play(rides, 2, false, false);
  assert.equal(rides.target, target, 'the ride goes on after using another car');
  taxi.position.z = target.lane.z;
  play(rides, 5);
  assert.equal(paid.length, 1);
  assert.ok(paid[0] >= 5);
  assert.deepEqual([rides.target, rides.holds], [null, false]);
  rides.reset();
  assert.equal(people.length, 0);
});

test('a pizza round: three pizzas from the store, each paid at the door', () => {
  const { createPizzaRound } = load('pizza-round.js', imports);
  const scooter = carAt(-1.6, 450), people = [], paid = [], flights = [];
  const store = { x: -12, z: 450, lane: { x: -1.6, z: 450 }, counter: { x: -11, y: 1, z: 450 } };
  const stack = { children: [{}, {}, {}] };
  const round = createPizzaRound({
    scooter, stops: new KerbStops([road], world), stores: { nearest: () => store }, people, stack, groundAt: world.ground,
    throwBox: (from, to, seconds, done) => flights.push(done), onLoad() {}, onReady() {}, onPay: (amount) => paid.push(amount)
  });
  const go = (seconds) => { for (let i = 0; i < seconds * 30; i++) { round.update(1 / 30, true, true); flights.splice(0).forEach((done) => done()); } };
  go(3);
  assert.equal(round.customers.length, 3);
  assert.equal(stack.children.filter((box) => box.visible).length, 3);
  assert.equal(round.store, null);
  while (round.customers.length) {
    const [{ stop }] = round.customers;
    Object.assign(scooter.position, stop.lane);
    go(2);
  }
  assert.equal(paid.length, 3);
  assert.equal(round.holds, false);
  assert.equal(round.store, store, 'back to the store');
  assert.equal(stack.children.some((box) => box.visible), false);
});

class IceCreamKid extends Customer {
  constructor(stop, home) {
    super(stop);
    Object.assign(this, { x: home.x, z: home.z, home, flavour: 1, grown: 0, asks: false, cone: false, served: false, path: [] });
  }

  follow(dt, pace) {
    if (this.path.length && this.walkTo(dt, this.path[0].x, this.path[0].z, pace)) this.path.shift();
    return !this.path.length;
  }

  hand(y) { return { x: this.x, y: y + 1, z: this.z }; }
  act() {}
}

test('ice cream: children come to the van, each gets one, and they go back', () => {
  const { createIceCreamRound } = load('ice-cream-round.js', { './ice-cream-kid.js': { IceCreamKid }, './keep-clear.js': { keepClear() {} }, './cash.js': cashModule });
  for (const heading of [0, Math.PI]) {
    const van = { ...carAt(-1.6, 400), heading }, people = [], paid = [], flights = [];
    van.speed = 12;
    const round = createIceCreamRound({
      van, stops: new KerbStops([road], world), people, player: {}, groundAt: world.ground,
      hand: (flavour, from, to, seconds, done) => flights.push(done), onServe() {}, onPay: (amount) => paid.push(amount), onShout() {}
    });
    const go = (seconds) => { for (let i = 0; i < seconds * 30; i++) { round.update(1 / 30, true, true); flights.splice(0).forEach((done) => done()); } };
    go(4);
    assert.ok(round.groups.length >= 3);
    const [{ stop, kids }] = round.groups;
    van.position.z = stop.z;
    go(1);
    assert.equal(round.holds, false, 'not while driving past');
    van.speed = 0;
    go(0.1);
    assert.equal(round.holds, true);
    for (let i = 0; i < 300 && round.holds; i++) go(1 / 30);
    assert.equal(round.holds, false);
    assert.ok(kids.every((kid) => kid.cone && Math.hypot(kid.x - van.position.x, kid.z - van.position.z) < 3.4), 'served at the van');
    assert.ok(kids.every((kid) => kid.x - van.position.x < -1.5), 'on their own side of it');
    assert.deepEqual(paid, [6 * kids.length]);
    van.speed = 12;
    go(12);
    assert.ok(kids.every((kid) => Math.hypot(kid.x - kid.home.x, kid.z - kid.home.z) < 0.1));
    van.position.z += 400;
    go(1);
    assert.ok(kids.every((kid) => !people.includes(kid)));
    round.update(1 / 30, false, false);
    assert.equal(people.length, 0, 'nobody waits for another car');
  }
});

test('oil only makes the car slip where a tyre touches it, and the gang only drops it ahead', () => {
  const { isAhead, touches } = load('oil-slicks.js', { 'three/webgpu': {}, 'three/tsl': {}, './tsl-materials.js': {} });
  const car = { position: { x: 0, z: 0 }, heading: 0, wheelbase: 2.8, track: 0.8 };
  assert.ok(isAhead(car, { x: 2, z: 30, heading: 0.2 }));
  assert.ok(!isAhead(car, { x: 2, z: -30, heading: 0 }));
  assert.ok(!isAhead(car, { x: 2, z: 30, heading: Math.PI }), 'not while it comes towards the player');
  assert.ok(touches(car, { x: 1.5, z: 1, size: 1.6 }));
  assert.ok(!touches(car, { x: 4, z: 1, size: 1.6 }));
});

test('the route on the map leads to the nearest goal', () => {
  const { JobMarkers } = load('map-jobs.js', { './map-creatures.js': { pinToEdge: () => ({}) } });
  const marks = [{ x: 5, z: 0 }, { x: 90, z: 0, goal: true }, { x: 40, z: 0, goal: true }];
  assert.equal(new JobMarkers(() => marks, () => ({ x: 0, z: 0 })).goal(), marks[2]);
  assert.equal(new JobMarkers(() => marks.slice(0, 1), () => ({ x: 0, z: 0 })).goal(), null);
  assert.equal(new JobMarkers(() => marks, () => ({ x: 0, z: 0 })).roams(), false);
});

test('the small map zooms in near a goal and keeps it in view', () => {
  const { JobMarkers } = load('map-jobs.js', { './map-creatures.js': { pinToEdge: () => ({}) } });
  const zoom = (away, goal = true) => new JobMarkers(() => [{ x: away, z: 0, goal }], () => ({ x: 0, z: 0 })).zoom(0.32, 115);
  assert.equal(zoom(600), 0.32);
  assert.equal(zoom(10, false), 0.32);
  assert.ok(zoom(100) > 0.6 && zoom(100) * 100 < 115 * 0.8);
  assert.equal(zoom(5), zoom(20), 'stops zooming in');
});

const SHOP = load('shop-items.js').SHOP_ITEMS;

test('upgrades cost cash, go up a level, and are kept', () => {
  const { Upgrades } = load('upgrades.js');
  const storage = memory({ 'blauwe-bliksem-cash': '500' }), cash = new Cash(storage);
  const shop = new Upgrades(SHOP, cash, storage), item = (id) => SHOP.find((i) => i.id === id);
  assert.equal(shop.take(item('donuts')), 'buy');
  assert.equal(shop.take(item('donuts')), 'buy');
  assert.deepEqual([cash.amount, shop.level('donuts'), shop.take(item('donuts')), cash.amount], [100, 2, 'poor', 100]);
  assert.equal(shop.take(item('repair'), false), 'done');
  assert.equal(shop.take(item('repair')), 'buy');
  assert.equal(shop.take(item('repair')), 'buy', 'can be bought again');
  assert.equal(shop.take(item('paint-blue')), 'buy');
  assert.equal(shop.worn.paint, 'paint-blue');
  assert.equal(shop.take(item('paint-red')), 'wear');
  assert.equal(cash.amount, 0);
  const later = new Upgrades(SHOP, new Cash(storage), storage);
  assert.deepEqual([later.level('donuts'), later.level('paint-blue'), later.worn.paint, later.worn.horn], [2, 1, 'paint-red', 'horn-car']);
  const broken = new Upgrades(SHOP, cash, memory({ 'blauwe-bliksem-upgrades': '{"levels":{"donuts":99},"worn":{"paint":"nope"}}' }));
  assert.deepEqual([broken.level('donuts'), broken.worn.paint], [3, 'paint-red']);
});

test('the wheel steps through the shop, and what was held on arrival does nothing', () => {
  const { ShopInput } = load('shop-input.js');
  const input = new ShopInput(), now = (steer, gas = 0, brake = 0) => input.update(0.1, { steer, gas, brake });
  assert.deepEqual({ ...now(0.9, 0, 1) }, { step: 0, buy: false, leave: false });
  now(0);
  assert.equal(now(0.8).step, 1);
  assert.equal(now(0.8).step, 0);
  let more = 0;
  for (let i = 0; i < 10; i++) more += now(0.8).step;
  assert.equal(more, 2, 'goes on while the wheel is turned');
  assert.equal(now(-0.8).step, -1);
  assert.deepEqual([now(0, 1).buy, now(0, 1).buy, now(0, 0, 1).leave], [true, false, true]);
});

test('the garage drives the car in, slows the city and brings the car back', () => {
  const { GarageVisit } = load('garage-visit.js');
  const garage = { x: 0, z: 0, y: 0, heading: 0, lane: { x: 0, z: 12 } };
  const car = { position: { x: 1, y: 0, z: 12 }, mesh: { position: { copy() {} }, rotation: {} }, heading: Math.PI / 2, speed: 9, halfLength: 2, front: 2 };
  let opened = 0;
  const visit = new GarageVisit({ car, nearest: () => garage, onArrive: () => opened++, onLeft() {} });
  const run = (seconds) => { for (let i = 0; i < seconds * 60; i++) visit.update(1 / 60, true); };
  run(1);
  assert.equal(visit.busy, false, 'not while driving past');
  car.speed = 1;
  run(2.5);
  assert.deepEqual([opened, visit.open], [1, true]);
  assert.ok(Math.abs(car.position.z - 2.5) < 1e-6 && visit.pace < 0.1);
  visit.leave();
  run(3);
  assert.equal(visit.busy, false, 'and does not open again by itself');
  assert.ok(Math.hypot(car.position.x - 1, car.position.z - 12) < 1e-6 && Math.abs(car.heading - Math.PI / 2) < 1e-6);
  assert.ok(visit.pace > 0.99);
});
