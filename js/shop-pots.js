import { GARAGE_SITES } from './garage-sites.js';
import { PIZZA_SITES } from './pizza-sites.js';
import { addBreakable } from './breakable-sites.js';
import { prand } from './random.js';
import { addPlantBed } from './plant-beds.js';
import { doorRight } from './shop-kinds.js';

const PAVEMENT = 0.22, SHARE = 0.3, OUT = 0.42; // m
const DOOR = 0.8, BESIDE = 0.78; // m from the end of the front to the door's middle, and from there to the pot
const POT = 0.42; // m high
const TAKEN = [...GARAGE_SITES, ...PIZZA_SITES];

// A plant in a pot beside the door of some shops
function placeShopPots(blocks) {
  for (const block of blocks) {
    for (const shop of block.shops || []) {
      if (shop.width < 4 || prand(shop.x, shop.z, 21) > SHARE) continue;
      if (TAKEN.some((s) => Math.abs(s.x - shop.x) < 9 && Math.abs(s.z - shop.z) < 9)) continue;
      const right = doorRight(shop.seed), along = (right ? shop.width - DOOR - BESIDE : DOOR + BESIDE) - shop.width / 2;
      const x = shop.x + shop.nz * along + shop.nx * OUT, z = shop.z - shop.nx * along + shop.nz * OUT;
      const site = { kind: 'pot', x, y: PAVEMENT, z, r: 0.24, height: 0.9 };
      addBreakable(site);
      addPlantBed({ x, y: PAVEMENT, z, pot: POT, site });
    }
  }
}

export { placeShopPots };
