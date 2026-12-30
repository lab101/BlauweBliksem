import { assembleCar } from './sports-car.js';
import { bodyParts } from './supercar-body.js';
import { AXLE, NOSE, TAIL, WHEEL_RADIUS } from './supercar-lines.js';
import { createSupercarMaterials } from './supercar-materials.js';
import { wheelParts } from './supercar-wheel.js';

const TRACK = 0.845;

// The player's second sports car: a low wedge with folded sides and its engine in the middle
const createSupercar = () => ({
  ...assembleCar({ bodyParts, wheelParts, track: TRACK, axle: AXLE, radius: WHEEL_RADIUS, ...createSupercarMaterials() }),
  lights: { headlight: [0.66, 0.55], zFront: 2.1 },
  rear: -TAIL, front: NOSE, wheelbase: AXLE * 2, wheelRadius: WHEEL_RADIUS, track: TRACK
});

export { createSupercar };
