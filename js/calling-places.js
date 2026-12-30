import { depots } from './depot-layout.js';
import { GEO } from './nyc-geodata.js';

// The places the player can use. They keep their colours in the distance, where the rest of the city turns pale, and
// have a warm light at their front. The engine gets the closest ones each frame.
const SLOTS = 4; // as in LightMaterial.ts
const OUT = 4; // m from the wall behind a garage or store to its light
const AMBER = [1, 0.62, 0.28], BLUE = [0.3, 0.62, 1];
const KINDS = { // reach of the light in m, how bright, from how far it shows in m
  garage: { reach: 13, power: 2.4, seen: 500, color: AMBER },
  pizza: { reach: 13, power: 2.4, seen: 400, color: AMBER },
  depot: { reach: 32, power: 2.2, seen: 900, color: AMBER },
  arena: { reach: 40, power: 0.6, seen: 1200, color: AMBER },
  portal: { reach: 12, power: 0.9, seen: 500, color: BLUE }
};

// x, y, z: a little in front of the middle of its front
function frontOf(kind, { x, z, heading, y = 0 }, out, up) {
  return { ...KINDS[kind], kind, x: x + Math.sin(heading) * out, y: y + up, z: z + Math.cos(heading) * out };
}

function callingPlaces({ garages, pizzaStores, portals }) {
  const { x, z, half, stands } = GEO.stadium;
  return [
    ...garages.map((g) => frontOf('garage', g, OUT, 2.6)),
    ...pizzaStores.map((s) => frontOf('pizza', s, OUT, 2.6)),
    ...portals.map((p) => frontOf('portal', p, 0, 3)),
    ...depots.map((d) => {
      const [dx, dz] = d.toWorld(0, -7);
      return { ...KINDS.depot, kind: 'depot', x: dx, y: 6, z: dz };
    }),
    ...[-1, 1].map((end) => ({ ...KINDS.arena, kind: 'arena', x: x + end * (half[0] + stands + 6), y: 9, z }))
  ];
}

const smooth = (from, to, v) => {
  const t = Math.max(0, Math.min(1, (v - from) / (to - from)));
  return t * t * (3 - 2 * t);
};

// The closest places as [{ place, share }], share 0..1. One that makes room for another has faded out by then
function closestPlaces(places, eye, slots = SLOTS) {
  const near = [];
  for (const place of places) {
    const away = Math.hypot(place.x - eye.x, place.z - eye.z) / place.seen;
    if (away < 1) near.push({ place, away });
  }
  near.sort((a, b) => a.away - b.away);
  const next = near[slots]?.away ?? 1;
  return near.slice(0, slots).map(({ place, away }) => ({ place, share: smooth(next, next * 0.8, away) }));
}

export { SLOTS, callingPlaces, closestPlaces };
