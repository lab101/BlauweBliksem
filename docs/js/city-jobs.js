import { KerbStops } from './kerb-stops.js';
import { createTaxiRides } from './taxi-rides.js';
import { seatGuest } from './taxi-guest.js';
import { createTaxiDoors } from './taxi-doors.js';
import { createBusJob } from './bus-job.js';
import { createPizzaRound } from './pizza-round.js';
import { createPizzaStores } from './pizza-stores.js';
import { createPizzaBoxes } from './pizza-boxes.js';
import { createIceCreamRound } from './ice-cream-round.js';
import { createIceCreamCones } from './ice-cream-cones.js';
import { createSpeechBalloons, ICE_CREAM } from './speech-balloons.js';
import { createStopCircles } from './stop-circles.js';
import { JobMarkers } from './map-jobs.js';
import { PIZZA_SITES } from './pizza-sites.js';

const SEEN = 140; // m from which a circle shows on the street
const HEARD = 240; // m from which people's balloons show
const GREEN = 0x2dff7a, RED = 0xff4a3d, BLUE = 0x38aaff;
const BALLOON = { taxi: 0, pizza: 1 };
const NOTES = [0x3ddc84, 0xc6ffdf, 0xffd84a];

// The work in the city: taxi rides, the bus, pizza deliveries and ice cream, for cash. Each goes with its own vehicle.
function createCityJobs({ scene, controllers, trafficSystem, world, particles, sounds, flash, earn, garages, pizzas, fare, busStops, places = [] }) {
  const { car } = controllers.entities;
  const model = (kind) => car.cars.find((c) => c.kind === kind);
  const stops = new KerbStops(trafficSystem.network.edges, world);
  const people = trafficSystem.guests, groundAt = world.ground;
  const balloons = createSpeechBalloons(scene), circles = createStopCircles(scene), boxes = createPizzaBoxes(scene), cones = createIceCreamCones(scene);
  const stores = createPizzaStores({
    scene, groundAt, sites: PIZZA_SITES,
    addCollider: (collider) => controllers.addCollider(collider)
  });

  function onPay(amount, x, y, z) {
    earn(amount);
    flash(`+$${amount}`, 'cash');
    sounds('cash');
    particles.chunks(26, { x, y, z, ground: groundAt(x, z), burst: 3.5, up: 5, size: [0.08, 0.15], shape: [1.5, 0.08, 0.8], colors: NOTES });
  }

  const taxi = createTaxiRides({
    taxi: car, stops, people, groundAt, onPay: (amount, ...place) => onPay(Math.round(amount * fare()), ...place), doors: createTaxiDoors(model('taxi').body),
    onDoor: (open) => sounds(open ? 'doorOpen' : 'doorShut'),
    onAboard: () => sounds('aboard'),
    onSeat: seatGuest
  });
  const pizza = createPizzaRound({
    load: pizzas, scooter: car, stops, stores, people, groundAt, onPay, stack: model('scooter').stack, throwBox: boxes.throwBox,
    onLoad: (count) => sounds('box', 0.7 + count * 0.15),
    onReady: (count) => flash(`${count} Pizzas`, 'pizza')
  });

  const bus = createBusJob({
    bus: car, stops: busStops, onPay,
    onDoor: (open) => sounds(open ? 'doorOpen' : 'doorShut'),
    onAboard: () => sounds('aboard', 0.6),
    onRiders: (count, seats) => model('bus').seat(count, seats),
    onLeave: (count) => flash(`${count} Passenger${count === 1 ? '' : 's'}`, 'bus'),
    onWrongWay: () => flash('Turn Around', 'bus')
  });

  const iceCream = createIceCreamRound({
    van: car, stops, people, player: trafficSystem.player, groundAt, onPay, hand: cones.hand,
    onServe: () => sounds('scoop'),
    onShout: (near) => sounds('kids', 0.25 + near * 0.75)
  });

  const far = ({ x, z }) => Math.hypot(x - car.position.x, z - car.position.z);

  function show(kind, customers, elapsed, camera) {
    for (const c of customers) {
      if (!c.hails || far(c) > HEARD) continue;
      balloons.show(kind, c.x, groundAt(c.x, c.z) + 2.05 * c.rig.s + 0.1, c.z, elapsed + c.phase % 1.6, camera, Math.min(1, c.arms[1] * 1.3));
    }
  }

  function showKids(elapsed, camera) {
    for (const kid of iceCream.shouting) {
      if (far(kid) < HEARD) balloons.show(ICE_CREAM + kid.flavour, kid.x, groundAt(kid.x, kid.z) + 2.1 * kid.rig.s + 0.1, kid.z, elapsed + kid.phase % 1.6, camera, kid.grown);
    }
  }

  function mark({ x, z }, color) {
    const away = far({ x, z });
    if (away < SEEN) circles.show(x, groundAt(x, z), z, color, Math.min(1, (SEEN - away) / 12));
  }

  // driving: the player sits in the car, on the road
  function update(dt, elapsed, driving, camera) {
    const works = car.kind;
    taxi.update(dt, works === 'taxi', driving);
    pizza.update(dt, works === 'scooter', driving);
    bus.update(dt, works === 'bus', driving);
    iceCream.update(dt, works === 'icecream', driving);
    controllers.held = driving && Boolean({ taxi, bus, scooter: pizza, icecream: iceCream }[works]?.holds);
    if (works === 'taxi') {
      show(BALLOON.taxi, taxi.hailing, elapsed, camera);
      if (taxi.target) mark(taxi.target.lane, GREEN);
    } else if (works === 'scooter') {
      show(BALLOON.pizza, pizza.customers, elapsed, camera);
      for (const c of pizza.customers) mark(c.stop.lane, GREEN);
      if (pizza.store) mark(pizza.store.lane, RED);
    }
    if (works === 'icecream') showKids(elapsed, camera);
    if (works === 'bus' && bus.target) mark(bus.target.lane, GREEN);
    if (driving) for (const garage of garages) mark(garage.lane, BLUE);
    stores.update(elapsed, controllers.getActiveEntity().position);
    boxes.update(dt, pizza.held);
    cones.update(dt, iceCream.held);
    balloons.flush();
    circles.flush();
  }

  // What the maps show, for the vehicle the player has
  function markers() {
    const works = car.kind, list = [];
    if (works === 'taxi') {
      const { hailing, target } = taxi;
      const nearest = hailing.reduce((a, b) => (!a || far(b) < far(a) ? b : a), null);
      for (const c of hailing) list.push({ icon: 'customer', x: c.x, z: c.z, name: c === nearest ? 'Taxi customer' : '', goal: c === nearest });
      if (target) list.push({ icon: 'target', x: target.lane.x, z: target.lane.z, name: 'Drop-off', goal: true });
    }
    if (works === 'icecream') for (const { stop } of iceCream.waiting) list.push({ icon: 'kid', x: stop.x, z: stop.z, name: '' });
    for (const s of stores.stores) list.push({ icon: 'store', x: s.lane.x, z: s.lane.z, name: 'Pizza store', goal: works === 'scooter' && s === pizza.store });
    for (const g of garages) list.push({ icon: 'garage', x: g.lane.x, z: g.lane.z, name: 'Garage' });
    list.push(...places);
    if (works === 'scooter') for (const c of pizza.customers) list.push({ icon: 'target', x: c.stop.lane.x, z: c.stop.lane.z, name: 'Pizza drop-off', goal: true });
    if (works === 'bus' && bus.target) list.push({ icon: 'bus', x: bus.target.lane.x, z: bus.target.lane.z, name: 'Bus stop', goal: true });
    return list;
  }

  return {
    update, taxi, pizza, bus, iceCream, stores, stops,
    markers: new JobMarkers(markers, () => controllers.getActiveEntity().position, () => car.kind === 'icecream' && controllers.activeMode === 'car'),
    reset() {
      taxi.reset();
      pizza.reset();
      bus.reset();
      boxes.clear();
      iceCream.reset();
      cones.clear();
      controllers.held = false;
    }
  };
}

export { createCityJobs };
