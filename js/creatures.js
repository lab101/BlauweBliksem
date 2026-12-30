import { createChickenFlamingoModel } from './chicken-flamingo-model.js';
import { createGiantRabbitModel } from './giant-rabbit-model.js';

// size: against the rabbit; speed: m/s; stride: m per two steps; health: donuts; delay: s until it (re)appears;
// near, far: m from the player where it lands; muzzle: height and reach of its throw; foot: half width and length;
// hitBoxes: from the ground up [top, half width, half depth]
const CREATURES = [
  {
    id: 'rabbit', label: 'MR Big ears', createModel: createGiantRabbitModel, size: 1, height: 24,
    speed: 3.8, stride: 9, health: 120, stars: 3, delay: 2, near: 90, far: 210,
    reload: 2.2, muzzle: [18.5, 5.5], missile: { size: 0.9, speed: 14, damage: 0.24, color: 0x2f7bff, tip: 0x7db4ff },
    footprint: 3.6, foot: [1.4, 1.7], fluff: [0x2f7bff, 0x7db4ff, 0xd9ecff, 0x1648c0],
    hitBoxes: [[5, 3.4, 2.6], [13.5, 4.8, 3.5], [18.5, 3.2, 3], [24, 2.4, 0.9]]
  },
  {
    id: 'chicken-flamingo', label: 'Chicken Flamingo', createModel: createChickenFlamingoModel, size: 0.55, height: 12,
    speed: 5.2, stride: 6.4, health: 70, stars: 2, delay: 4, near: 60, far: 160,
    reload: 1.7, muzzle: [10, 3], missile: { size: 0.6, speed: 17, damage: 0.15, color: 0xff5fa2, tip: 0xffb3d3 },
    footprint: 1.8, foot: [0.6, 0.6], fluff: [0xff5fa2, 0xffb3d3, 0xfff1e2, 0xffc531],
    hitBoxes: [[4.6, 1.4, 1.2], [8.2, 2.3, 2.8], [12.5, 1.3, 2]]
  }
];

export { CREATURES };
