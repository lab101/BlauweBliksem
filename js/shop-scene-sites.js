import { foodArea } from './food-areas.js';
import { SHOP_KINDS, kindOf } from './shop-kinds.js';
import { BARS, EATERIES } from './sidewalk-models.js';

// What goes on in front of which shops. share: of them; alike, apart: m to the next of its kind, and to any other scene
const SCENES = [
  { kind: 'queue', share: 0.4, alike: 240, apart: 90, shops: ['JEWELLER', 'SNEAKERS', 'CLOCKS & WATCHES', 'SNEAKER TEMPLE'] },
  { kind: 'bikes', share: 0.65, alike: 240, apart: 90, shops: ['BIKE SHOP'] },
  { kind: 'band', share: 0.65, alike: 240, apart: 90, shops: ['GUITARS & DRUMS', 'Jazz Club'] },
  { kind: 'coffee', share: 1, alike: 200, apart: 40, shops: null },
  { kind: 'plants', share: 0.9, alike: 80, apart: 30, shops: ['PLANT JUNGLE', 'Flowers'] },
  { kind: 'bench', share: 0.7, alike: 60, apart: 16, shops: BARS },
  { kind: 'tables', share: 0.55, alike: 75, apart: 32, shops: EATERIES },
  { kind: 'boxes', share: 0.22, alike: 48, apart: 12, shops: null }
];
const HATCH = 2.5; // m from a coffee shop's door to the middle of its window

// doors: of shop-doors.js. free(x, z, r): nothing stands there and it is pavement. onCorner(x, z): near a crossing.
// A site's at(along, out) is a place m from its door along the front, towards the middle of the shop, and m from the wall
function shopSceneSites(doors, free, onCorner = () => false, random = Math.random) {
  const sites = [], cells = new Map(), CELL = 60;
  const beside = (x, z, reach, ok) => {
    for (let i = Math.floor((x - reach) / CELL); i <= Math.floor((x + reach) / CELL); i++) {
      for (let j = Math.floor((z - reach) / CELL); j <= Math.floor((z + reach) / CELL); j++) if (cells.get(i + ',' + j)?.some(ok)) return true;
    }
    return false;
  };
  const near = new Map();
  for (const door of doors) {
    const key = Math.floor(door.x / CELL) + ',' + Math.floor(door.z / CELL);
    if (near.has(key)) near.get(key).push(door); else near.set(key, [door]);
  }
  for (const { kind, share, alike, apart, shops } of SCENES) {
    for (const door of doors) {
      const { shop, nx, nz } = door, name = SHOP_KINDS[kindOf(shop.namePick)].name;
      if (shops ? !shops.includes(name) : kind === 'coffee' ? shop.width < 5.4 || !onCorner(shop.x, shop.z) : shop.width < 4) continue;
      // Side by side where people come to eat
      const food = kind === 'tables' && foodArea(door.x, door.z), same = food ? 9 : alike, other = food ? 9 : apart;
      if (random() > (food ? 0.8 : share)) continue;
      if (beside(door.x, door.z, alike, (s) => Math.hypot(s.x - door.x, s.z - door.z) < (s.kind === kind ? same : Math.max(other, food ? 0 : s.apart)))) continue;
      const side = Math.sign((shop.x - door.x) * nz - (shop.z - door.z) * nx) || 1;
      const at = (along, out) => ({ x: door.x + nz * side * along + nx * out, z: door.z - nx * side * along + nz * out });
      const open = (along, out, r = 0.32) => { const { x, z } = at(along, out); return free(x, z, r); };
      if (!open(0, 0.9)) continue;
      const site = { kind, apart, name, door, side, x: door.x, z: door.z, out: Math.atan2(nx, nz), along: Math.atan2(nz * side, -nx * side), at, open };
      const row = (from, step, most, ok) => { let n = 0; while (n < most && ok(from + n * step)) n++; return n; };
      if (kind === 'queue') {
        site.room = row(1.1, 0.75, 8, (along) => open(along, 0.75) && open(along, 1.35, 0.15));
        if (site.room < 4) continue;
      } else if (kind === 'coffee') {
        if (![1.2, HATCH, 3.8].every((along) => open(along, 0.6, 0.35) && open(along, 1.9, 0.3))) continue;
        site.room = row(HATCH, 0.75, 7, (along) => open(along, 1.9, 0.25));
        if (site.room < 4) continue;
        // Where people come from, and go with their cup
        site.exits = [door];
        const i = Math.floor(door.x / CELL), j = Math.floor(door.z / CELL);
        for (let a = i - 1; a <= i + 1; a++) for (let b = j - 1; b <= j + 1; b++) for (const other of near.get(a + ',' + b) ?? []) {
          const ahead = (other.x - door.x) * nx + (other.z - door.z) * nz;
          if (other !== door && other.nx * nx + other.nz * nz > 0.99 && Math.abs(ahead) < 0.3 && Math.hypot(other.x - door.x, other.z - door.z) < 26) site.exits.push(other);
        }
      } else if (kind === 'plants') {
        site.room = 0.85 + 0.5 * row(0.85, 0.5, Math.floor((shop.width - 1.6) * 2), (along) => open(along, 0.45, 0.3) && open(along, 0.95, 0.25));
        if (site.room < 2.6) continue;
      } else if (kind === 'bench') {
        if (shop.width < 4.4 || ![1.45, 2.05, 2.65, 3.2].every((along) => open(along, 0.5, 0.32))) continue;
      } else if (kind === 'boxes') {
        site.end = shop.width - 1.0;
        site.room = 0.5 * row(site.end - 0.3, -0.5, Math.floor(Math.min(3.2, shop.width - 2.6) * 2), (along) => open(along, 0.5, 0.35));
        if (site.room < 0.9) continue;
      } else if (kind === 'tables') {
        site.room = row(1.75, 2.1, Math.max(1, Math.floor((shop.width - 1.5) / 2.1)), (along) => [-0.65, 0, 0.65].every((d) => open(along + d, 0.85, 0.32)) && open(along, 1.8, 0.3));
        if (!site.room) continue;
      } else if (![0.9, 2.1, 3.3].every((along) => open(along, 1.15, 0.45))) continue;
      sites.push(site);
      const key = Math.floor(site.x / CELL) + ',' + Math.floor(site.z / CELL);
      if (cells.has(key)) cells.get(key).push(site); else cells.set(key, [site]);
    }
  }
  return sites;
}

export { shopSceneSites, HATCH };
