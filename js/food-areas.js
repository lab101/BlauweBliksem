import { SHOP_KINDS } from './shop-kinds.js';

// Neighbourhoods full of restaurants and bars: x0, x1, z0, z1, and what they serve there
const FOOD_AREAS = [
  { name: 'Little Italy', box: [575, 722, 3760, 3996], shops: ['Trattoria', 'PIZZA', 'Gelato', 'WINE BAR', 'Trattoria', 'COFFEE HOUSE', 'CHEESE SHOP', 'PIZZA', 'BAKERY'] },
  { name: 'Chinatown', box: [560, 815, 4256, 4425], shops: ['NOODLE KITCHEN', 'SUSHI BAR', 'NOODLE KITCHEN', 'FISH MARKET', 'NOODLE KITCHEN', 'BAKERY', 'GREEN GROCER', 'All Night Diner'] },
  { name: 'Koreatown', box: [-285, 5, 700, 750], shops: ['NOODLE KITCHEN', 'STEAKHOUSE', 'CORNER BAR', 'SUSHI BAR', 'DONUT CORNER', 'All Night Diner', 'NOODLE KITCHEN'] },
  { name: 'East Village', box: [385, 840, 2525, 2715], shops: ['TAQUERIA', 'CORNER BAR', 'BURGERS & SHAKES', 'WINE BAR', 'PIZZA', 'WAFFLES & SHAKES', 'COFFEE HOUSE', 'NOODLE KITCHEN', 'Trattoria'] }
];
const SHARE = 0.86; // of the shops there

const foodArea = (x, z, edge = 0) => FOOD_AREAS.find(({ box: [x0, x1, z0, z1] }) => x > x0 - edge && x < x1 + edge && z > z0 - edge && z < z1 + edge);

// The namePick of a shop in one of them (see kindPick in shop-kinds.js), or null. pick, luck: 0..1
function foodPick(x, z, pick, luck) {
  const area = foodArea(x, z);
  if (!area || luck > SHARE) return null;
  const name = area.shops[Math.floor(pick * area.shops.length)];
  return (SHOP_KINDS.findIndex((kind) => kind.name === name) + 0.5) / SHOP_KINDS.length;
}

export { FOOD_AREAS, foodArea, foodPick };
