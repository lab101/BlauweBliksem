import * as THREE from 'three/webgpu';
import { BUSHES, bush, deadTree, joshuaTree, yucca } from './track-bushes.js';
import { barrelCactus, cholla, pricklyPear, saguaro } from './track-cacti.js';
import { noise } from './track-noise.js';
import { stone } from './track-rocks.js';
import { merged, spots } from './track-scatter.js';

// Three versions of everything: full detail close to the road, simpler from the first distance on, and plain from the last
const LEVELS = [36, 100]; // m from the road

// All that grows and lies loose in the desert. free(x, z, r): whether nothing was built there
function createPlants(ground, { build, rock }, free) {
  const { land } = ground.map, group = new THREE.Group(), solid = [];
  const at = (x, z) => Math.round((z - land.minZ) / land.cell) * ground.columns + Math.round((x - land.minX) / land.cell);
  const inside = { minX: land.minX + 20, maxX: land.maxX - 20, minZ: land.minZ + 20, maxZ: land.maxZ - 20 };
  const clear = (x, z, r, margin) => {
    const { away } = ground, d = away[at(x, z)];
    return d > margin && ground.pad(x, z) < 0.05 && ground.lifts[at(x, z)] > 0.5 && free(x, z, r);
  };
  const levels = (make) => [0, 1, 2].flatMap(make), level = (x, z, tall = 0) => LEVELS.filter((far) => ground.away[at(x, z)] > far + tall).length;
  const stand = (x, z, sink = 0.05) => ground.land(x, z) - sink;
  const cacti = spots(inside, 27, 201, (x, z, r) => r(3) < 0.3 + noise(x / 170, z / 170, 7) * 0.45 && clear(x, z, 3, 38) && { shape: Math.floor(r(4) * 6) + 6 * level(x, z, 18), y: stand(x, z), size: 0.75 + r(5) * 0.55, lean: (r(6) - 0.5) * 0.09, tilt: (r(7) - 0.5) * 0.09 });
  for (const { x, z, size } of cacti) solid.push({ x, z, r: 0.3 * size });
  group.add(merged('TrackCactus', levels((level) => Array.from({ length: 6 }, (_, i) => saguaro(i * 7 + 2, level))), cacti, build));
  const low = levels((n) => [barrelCactus(1, n), barrelCactus(4, n), pricklyPear(2, n), pricklyPear(9, n), cholla(3, n), cholla(8, n), yucca(3, n), yucca(6, n), yucca(12, n)]), kinds = low.length / 3;
  group.add(merged('TrackSucculent', low, spots(inside, 15, 231, (x, z, r) => r(3) < [0.36, 0.3, 0.16][level(x, z)] && clear(x, z, 1.5, 26) && { shape: Math.floor(r(4) * kinds) + kinds * level(x, z), y: stand(x, z), size: 0.9 + r(5) * 0.7 }), build));
  const bushes = levels((n) => Object.keys(BUSHES).map((kind, i) => bush(kind, i + 1, n)));
  group.add(merged('TrackShrub', bushes, spots(inside, 7.4, 261, (x, z, r) => {
    const thick = noise(x / 45, z / 45, 33) * 0.62, d = ground.away[at(x, z)];
    return r(3) < thick * (d < 110 ? 1 : 0.55) && clear(x, z, 1, 22) && { shape: Math.floor(r(4) * 5) + 5 * level(x, z), y: stand(x, z), size: 0.8 + r(5) * 1.1, tall: 0.8 + r(6) * 0.4 };
  }), build));
  const trees = spots(inside, 70, 281, (x, z, r) => r(3) < 0.5 && clear(x, z, 3, 42) && { shape: Math.floor(r(4) * 6) + 6 * level(x, z, 24), y: stand(x, z), size: 0.9 + r(5) * 0.6 });
  for (const { x, z } of trees) solid.push({ x, z, r: 0.25 });
  group.add(merged('TrackTree', levels((n) => [1, 4, 11].flatMap((seed) => [deadTree(seed, n), joshuaTree(seed, n)])), trees, build));

  const stones = levels((n) => Array.from({ length: 5 }, (_, i) => stone(i * 5 + 1, [5, 4, 2][n]))), small = Array.from({ length: 4 }, (_, i) => stone(i * 5 + 40, 1));
  const boulders = spots(inside, 31, 301, (x, z, r) => r(3) < noise(x / 90, z / 90, 41) * 0.75 && clear(x, z, 4, 34) && { shape: Math.floor(r(4) * 5) + 5 * level(x, z), y: stand(x, z, 0.1), size: 0.6 + r(5) ** 3 * 3.4, tilt: r(6) - 0.5 });
  for (const { x, z, size } of boulders) solid.push({ x, z, r: size * 0.85 });
  group.add(merged('TrackBoulder', stones, boulders, rock, ({ size }) => 0.16 + size * 0.05));
  group.add(merged('TrackStone', small, spots(inside, 6.3, 321, (x, z, r) => level(x, z) < 2 && r(3) < noise(x / 30, z / 30, 43) * 0.55 && clear(x, z, 0.4, 14) && { shape: Math.floor(r(4) * 4), y: stand(x, z, 0.02), size: 0.08 + r(5) ** 2 * 0.36, tilt: r(6) }), rock, () => 0.12));
  return { group, solid };
}

export { createPlants };
