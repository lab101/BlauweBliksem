import { HOTSPOTS } from './famous-places.js';

const RING = Array.from({ length: 8 }, (_, i) => i / 8 * Math.PI * 2);
const TRIES = 90, EACH = 2, APART = 130, ELSEWHERE = 16; // a famous place; m; on other wide sidewalks

const siteAt = (kind, x, z, out, free, more = {}) => {
  const nx = Math.sin(out), nz = Math.cos(out), at = (along, far) => ({ x: x + nz * along + nx * far, z: z - nx * along + nz * far });
  const open = (along, far, r = 0.3) => { const p = at(along, far); return free(p.x, p.z, r); };
  return { kind, x, z, out, along: Math.atan2(nz, -nx), side: 1, at, open, free, door: { x: Infinity, z: 0 }, ...more };
};

// carts: { x, z, out: which way people order, broken }
function hotDogSites(carts, free) {
  return carts.map((cart) => {
    const site = siteAt('hotdogs', cart.x, cart.z, cart.out, free, { cart });
    site.room = 0;
    while (site.room < 5 && site.open(0.05 + site.room * 0.74, 1.12, 0.25)) site.room++;
    return site;
  }).filter(({ room }) => room > 0);
}

// Where there is room for a dancer with people around them. doors: of shop-doors.js
function danceSites(free, doors, taken = () => false, random = Math.random) {
  const sites = [];
  const fits = (x, z) => free(x, z, 1.2) && RING.every((a) => free(x + Math.sin(a) * 1.7, z + Math.cos(a) * 1.7, 0.3));
  function add(x, z) {
    if (sites.some((s) => Math.hypot(s.x - x, s.z - z) < APART) || taken(x, z) || !fits(x, z)) return false;
    let best = null, most = 0;
    for (const out of RING) {
      const site = siteAt('dancer', x, z, out, free), seen = [-1.4, -1.05, -0.7, -0.35, 0, 0.35, 0.7, 1.05, 1.4].filter((a) => site.open(Math.sin(a) * 2.8, Math.cos(a) * 2.8)).length;
      if (seen > most && site.open(-1.35, -1.45, 0.35)) { most = seen; best = site; }
    }
    if (most < 6) return false;
    sites.push(best);
    return true;
  }
  for (const [x0, z0, x1, z1, reach] of HOTSPOTS) {
    for (let i = 0, n = 0; i < TRIES && n < EACH; i++) {
      const u = random();
      if (add(x0 + (x1 - x0) * u + (random() - 0.5) * reach * 1.2, z0 + (z1 - z0) * u + (random() - 0.5) * reach * 1.2)) n++;
    }
  }
  for (let i = 0, n = 0; i < 1500 && n < ELSEWHERE; i++) {
    const door = doors[Math.floor(random() * doors.length)], far = 2.6 + random() * 1.6;
    if (add(door.x + door.nx * far, door.z + door.nz * far)) n++;
  }
  return sites;
}

export { hotDogSites, danceSites };
