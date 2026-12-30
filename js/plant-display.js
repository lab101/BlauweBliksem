import { PLANTS, STEPS } from './sidewalk-models.js';

const FLOWERS = ['roses', 'sunnies', 'lavender', 'peonies'], LOW = ['cactus', 'succulent', 'violets', 'fern', 'orchid', 'daisies', 'tulips'], HIGH = ['palm', 'bonsai', 'monstera', 'sunflowers', 'snakeplant', 'plant'];
const between = (a, b) => a + Math.random() * (b - a);
const mixed = (list) => list.map((one) => [Math.random(), one]).sort((a, b) => a[0] - b[0]).map(([, one]) => one);

// What a plant store has out on the sidewalk, each one its own mix. put(kind, along, out, yaw, more): see shop-scenes.js
function plantDisplay({ site, put }) {
  const tall = mixed(HIGH), low = mixed(LOW), cut = mixed(FLOWERS), florist = site.name === 'Flowers';
  const stand = (kind, along, out, up = 0, size = between(0.85, 1.15)) => put(kind, along, out, between(0, 6.3), { up, size, loose: 0.16 * size, plant: true, tall: (PLANTS[kind] ?? 0.5) * size });
  let along = 0.85, block = Math.random() < 0.5 ? 0 : 1;
  const end = Math.min(site.room, 6);
  while (along < end - 0.3) {
    if (block % 3 === 0 && along + 1.5 < end) {
      // Wooden steps full of small ones
      put('steps', along + 0.75, 0.5, site.out, { loose: 0.5 });
      STEPS.forEach(([up, z], line) => { for (let i = 0; i < 4; i++) stand(low[(i + line * 3 + block) % low.length], along + 0.2 + i * 0.37, 0.5 + z, up, between(0.75, 1)); });
      along += 1.75;
    } else if (block % 3 === 1) {
      // Crates with something on them, and a big one next to them
      put('crate', along + 0.32, 0.38, site.out + between(-0.08, 0.08), { loose: 0.3 });
      for (const x of [0.16, 0.46]) stand(low[Math.floor(Math.random() * low.length)], along + x, 0.38, 0.31);
      stand(cut[block % cut.length], along + 0.18, 0.92);
      stand(tall[block % tall.length], along + 0.95, 0.5, 0, between(0.95, 1.25));
      stand(low[(block + 4) % low.length], along + 0.7, 0.98);
      along += 1.45;
    } else {
      // Buckets of flowers in two rows, or a row of big plants
      for (let i = 0; i < 3; i++) {
        stand(florist || i % 2 ? cut[(i + block) % cut.length] : tall[(i + block + 1) % tall.length], along + 0.2 + i * 0.42, 0.36, 0, between(0.95, 1.2));
        if (i < 2) stand(florist ? cut[(i + block + 2) % cut.length] : low[(i + block) % low.length], along + 0.42 + i * 0.42, 0.85);
      }
      along += 1.4;
    }
    block++;
  }
}

export { plantDisplay };
