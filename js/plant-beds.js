import { prand } from './random.js';

// Where plants stand: { x, y, z, yaw, length (along yaw), width, site (breakable-sites.js), pot }
// plants: a list of its own instead (see sidewalk-finds.js), or grow(bed) gives them (tree-feet.js)
const plantBeds = [];
const plantState = { changes: 0, clock: 0 }; // counts plants knocked over (plant.down: { at, heading, torn }), by this clock (s)
const grown = new WeakMap();

const addPlantBed = (bed) => { plantBeds.push(bed); };

const STRETCH = 11; // m of a strip that is planted alike
const MIXES = [
  ['grass', 'lavender', 'grass', 'lavender'], ['shrub', 'hydrangea', 'shrub', 'hosta'], ['tulips', 'tulips', 'daisies', 'grass'],
  ['fern', 'hosta', 'fern', 'shrub'], ['daisies', 'grass', 'daisies', 'yucca'], ['hydrangea', 'hosta', 'hydrangea', 'fern'], ['lavender', 'yucca', 'daisies', 'grass']
];
const POTS = ['laurel', 'laurel', 'hydrangea', 'yucca', 'fern', 'lavender', 'grass', 'tulips', 'daisies', 'hosta'];
const APART = 0.62; // m

const pick = (list, chance) => list[Math.min(list.length - 1, Math.floor(chance * list.length))];

function plantsOf(bed) {
  if (bed.plants) return bed.plants;
  if (!grown.has(bed)) grown.set(bed, (bed.grow ?? plant)(bed));
  return grown.get(bed);
}

// The plants of a bed: { kind, x, y, z, turn, size, tint, flower (0..1) }. The same bed always gives the same ones.
function plant(bed) {
  const { x, y, z, yaw = 0, length, width } = bed;
  if (bed.pot) return [{ kind: pick(POTS, prand(x, z, 1)), x, y: y + bed.pot, z, turn: prand(x, z, 2) * 6.28, size: 0.62 + prand(x, z, 3) * 0.12, tint: prand(x, z, 4), flower: prand(x, z, 5) }];
  const sx = Math.floor(x / STRETCH), sz = Math.floor(z / STRETCH), mix = pick(MIXES, prand(sx, sz, 6)), flower = prand(sx, sz, 7);
  const long = Math.max(1, Math.round(length / APART)), across = Math.max(1, Math.round(width / APART)), cos = Math.cos(yaw), sin = Math.sin(yaw), plants = [];
  for (let i = 0; i < long; i++) {
    for (let k = 0; k < across; k++) {
      const c = (n) => prand(x + i * 3.1, z + k * 5.7, n);
      const u = ((i + 0.5) / long - 0.5) * length + (c(8) - 0.5) * 0.24, v = ((k + 0.5) / across - 0.5) * width + (c(9) - 0.5) * 0.24;
      plants.push({ kind: pick(mix, c(10)), x: x + u * cos + v * sin, y, z: z - u * sin + v * cos, turn: c(11) * 6.28, size: 0.86 + c(12) * 0.36, tint: c(13), flower: (flower + c(14) * 0.3) % 1 });
    }
  }
  return plants;
}

export { plantBeds, plantState, addPlantBed, plantsOf };
