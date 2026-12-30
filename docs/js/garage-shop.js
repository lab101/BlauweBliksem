import { GarageVisit } from './garage-visit.js';
import { ShopInput } from './shop-input.js';
import { createShopScreen } from './shop-screen.js';

const BUY = 1 << 1, LEAVE = 1 << 2, NEXT = 1 << 15, PREV = 1 << 17; // ✕, ○ and the d-pad

// The shop in the garage: one item at a time, shown on the car itself.
// wheel(): { steer, gas, brake, inputs } or null. onOpen(open), onTake(item, does), preview(item), isDamaged()
function createGarageShop({ element, items, upgrades, controllers, garages, wheel, sounds, onOpen, onTake, preview, isDamaged }) {
  const { car } = controllers.entities;
  const input = new ShopInput(), screen = createShopScreen(element, press);
  let at = 0, own = null, held = 0;

  const visit = new GarageVisit({
    car, nearest: garages.nearest,
    onArrive() {
      at = 0;
      own = car.model;
      input.reset();
      held = -1;
      show();
      screen.show(true);
      onOpen(true);
      sounds('doorOpen');
    },
    onLeft: () => controllers.resetInput()
  });

  const needed = (item) => item.id !== 'repair' || isDamaged();

  function show(side) {
    const item = items[at], shown = item.show && !(item.wear === 'paint' && own.kind === 'supercar') ? car.cars.find(({ kind }) => kind === item.show) : own;
    if (car.model !== shown) controllers.setCar(shown);
    preview(item);
    screen.render(item, upgrades.offer(item, needed(item)), upgrades.level(item.id), side);
  }

  function close() {
    screen.show(false);
    preview(null);
    if (own && car.model !== own) controllers.setCar(own);
    own = null;
    onOpen(false);
  }

  function press(action) {
    if (!visit.open) return;
    if (action === 'leave') {
      close();
      visit.leave();
      sounds('doorShut');
    } else if (action === 'buy') {
      const item = items[at], does = upgrades.take(item, needed(item));
      if (does === 'buy' || does === 'wear') {
        onTake(item, does);
        show();
        screen.cheer();
      } else {
        screen.refuse();
        sounds('blocked');
      }
    } else {
      const side = action === 'next' ? 1 : -1;
      at = (at + side + items.length) % items.length;
      show(side);
      sounds('tick');
    }
  }

  function listen(dt) {
    const state = wheel();
    if (!state) return;
    const pressed = state.inputs & ~held;
    held = state.inputs;
    const { step, buy, leave } = input.update(dt, state);
    if (leave || pressed & LEAVE) press('leave');
    else if (buy || pressed & BUY) press('buy');
    else if (step || pressed & (NEXT | PREV)) press(step > 0 || pressed & NEXT ? 'next' : 'prev');
  }

  return {
    get busy() { return visit.busy; },
    get open() { return visit.open; },
    get pace() { return visit.pace; },
    press,
    // dt: real time
    update(dt, free, camera) {
      if (visit.open) listen(dt);
      visit.update(dt, free);
      visit.look(camera);
      garages.update(car.position);
    },
    cancel() {
      if (visit.open) close();
      visit.cancel();
    }
  };
}

export { createGarageShop };
