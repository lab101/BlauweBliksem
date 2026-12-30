import { Fn, abs, cameraPosition, dot, exp, float, floor, fract, length, max, min, mix, normalize, positionWorld, sign, sin, smoothstep, step, uniform, vec2, vec3 } from 'three/tsl';

// How far off the depth in the house fronts is drawn, in metres; set by the quality, 0 leaves it out
const facadeReach = uniform(220);
// How far off balconies, air conditioners and the like stick out of the houses (facade-parts.js), in metres
const partsReach = uniform(170);

const chance = (a, b) => fract(sin(a.mul(12.9898).add(b.mul(78.233))).mul(43758.5453));

// 1 where the wall is near enough for depth, 0 where it is too far or its cells too small on the screen
const nearFacade = (fw) => {
  const away = length(positionWorld.sub(cameraPosition));
  return float(1).sub(smoothstep(facadeReach.mul(0.6), facadeReach.max(0.01), away)).mul(float(1).sub(smoothstep(0.04, 0.12, max(fw.x, fw.y))));
};

/**
 * Windows that lie back in the wall: the view and the sun are followed from the front of the wall to the glass.
 * cell: place within the window's cell; size: the cell in metres; low, high: corners of the opening in the cell;
 * depth: metres. x: how much of the glass is seen (the rest is the side of the opening), y: sunlight on it,
 * z: light on the side that is seen.
 */
const recess = ({ cell, size, low, high, depth, fw, normal, alongZ, sun, near }) => Fn(() => {
  const right = vec3(normal.z.negate(), 0, normal.x).mul(mix(sign(normal.z).negate(), sign(normal.x), alongZ));
  const slope = (direction, facing) => vec2(dot(direction, right), direction.y).div(max(facing, 0.12)).mul(depth).div(size);
  const view = normalize(positionWorld.sub(cameraPosition));
  const place = cell.add(slope(view, abs(dot(view, normal))).mul(near)).toVar();
  const soft = fw.max(0.004).toVar();
  const within = (p, wide) => {
    const a = smoothstep(low.sub(wide), low.add(wide), p), b = float(1).sub(smoothstep(high.sub(wide), high.add(wide), p));
    return a.x.mul(a.y).mul(b.x).mul(b.y);
  };
  const glass = within(place, soft);
  const facing = dot(sun, normal);
  const lit = within(place.add(slope(sun, facing)), soft.add(0.012));
  const light = mix(1, mix(0.5, 1, lit), smoothstep(0, 0.12, facing));
  const below = step(place.y, low.y), above = step(high.y, place.y);
  const side = mix(mix(0.62, 1.05, below), 0.34, above);
  return vec3(mix(1, glass, near), mix(1, light, near), side);
})();

// Every house its own shade of the wall: a tint to multiply it with
const houseTint = (seed, tone) => {
  const light = chance(seed, tone.mul(7)).mul(0.42).add(0.74), warm = chance(tone.mul(13), seed).sub(0.5).mul(0.2);
  return vec3(light.mul(warm.add(1)), light, light.mul(float(1).sub(warm)));
};

// The row of blocks under the edge of the roof. x: how much of one covers this place, y: the shade around it
const DENTIL = 0.34, TOP = 0.36, BOTTOM = 0.66; // m, the last two below the roof
const dentils = (along, fromTop, footprint) => {
  const soft = max(footprint, 0.008), x = abs(fract(along.div(DENTIL)).sub(0.5)).mul(DENTIL);
  const row = smoothstep(TOP, soft.add(TOP), fromTop).mul(float(1).sub(smoothstep(float(BOTTOM), soft.add(BOTTOM), fromTop)));
  const block = float(1).sub(smoothstep(0.09, soft.add(0.09), x));
  const crisp = float(1).sub(smoothstep(0.08, 0.2, footprint));
  const shade = row.mul(float(1).sub(block)).mul(0.5).add(smoothstep(1.15, BOTTOM, fromTop).mul(step(BOTTOM, fromTop)).mul(0.25));
  return vec2(row.mul(mix(0.6, block, crisp)), mix(shade.mul(0.6), shade, crisp));
};

// The shade in the corner between a wall and the pavement: 1 in the open, less towards the ground. See wall-shade.js
const footShade = () => float(1).sub(exp(positionWorld.y.sub(0.22).max(0).div(-0.42)).mul(0.42));

export { footShade, facadeReach, partsReach, nearFacade, recess, houseTint, dentils };
