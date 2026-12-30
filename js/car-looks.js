import { bodyColor } from './sports-car-materials.js';
import { supercarColor, PEARL } from './supercar-paint.js';
import { taxiColor } from './taxi-color.js';

const factory = { sports: 0xb80d0d, supercar: PEARL }; // paint until you buy one
let last = null;
const TAXI = 0xffbe14, GOLD = 0xd99a10;

// Paints the player's cars as bought, or as they would look with `item`
function dressCars(upgrades, item = null) {
  last = upgrades;
  const paint = item?.wear === 'paint' ? item : upgrades.items.find(({ id }) => id === upgrades.worn.paint);
  bodyColor.value.set(paint.prices[0] ? paint.color : factory.sports);
  supercarColor.value.set(paint.prices[0] ? paint.color : factory.supercar);
  const golden = item?.id === 'gold' || upgrades.level('gold');
  taxiColor.value.set(golden ? GOLD : TAXI);
  taxiColor.style.value = golden ? 8 : 0;
}

function factoryPaint(kind, hex) {
  factory[kind] = hex;
  if (last) dressCars(last);
}

export { dressCars, factoryPaint };
