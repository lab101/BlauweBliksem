import { FIELD, STEP } from './height-field.js';

// The warm light that sunlit walls throw into the shade across the street, worked out ahead for four heights above the
// ground by tools/bake.mjs (bake-bounce.js). Its colours: what falls on a wall that faces the lit ones (east), on the
// ground, and on walls that face south and north, as the root of the share of the sun's light / MOST
const BOUNCE = { width: FIELD.width >> 1, height: FIELD.height >> 1, step: STEP * 2, heights: [0.5, 7, 22, 60], most: 0.6 };
const BOUNCE_FILE = 'bounce.bin';

export { BOUNCE, BOUNCE_FILE };
