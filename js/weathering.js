import { Fn, abs, clamp, float, fract, mix, normalWorldGeometry, positionWorld, sin, smoothstep, step, vec2, vec3 } from 'three/tsl';

const SOOT = vec3(0.045, 0.04, 0.034), RUST = vec3(0.24, 0.09, 0.035), SALT = vec3(0.62, 0.59, 0.53);

const chance = (a, b) => fract(sin(a.mul(12.9898).add(b.mul(78.233))).mul(43758.5453));

/**
 * A wall as the years left it. wall: its colour; along, up: metres; below: metres under the roof's edge; house: vec2,
 * its own numbers; cell, sill: place in the window's cell and where its sill is; bay: size of the cell in metres;
 * noise: vec2 -> vec4 (four layers at once).
 */
const weatheredWall = ({ wall, along, up, below, house, cell, sill, bay, open, noise }) => Fn(() => {
  const age = chance(house.x, house.y.mul(9)).toVar(); // some were just cleaned, some never
  const dirt = age.mul(0.75).add(0.35);
  const place = vec2(along, up).add(house.mul(17)).toVar();
  const broad = noise(place.mul(0.09)).toVar(), middle = noise(place.mul(0.55)).toVar(), fine = noise(place.mul(3.1)).toVar();
  const result = vec3(wall).toVar();

  // Cloudy differences in tone, and patches laid later in another batch
  result.mulAssign(float(1).add(broad.x.sub(0.5).mul(0.55)).add(middle.y.sub(0.5).mul(0.34)).add(fine.x.sub(0.5).mul(0.22)));
  const patched = smoothstep(0.66, 0.7, broad.y.add(middle.z.sub(0.5).mul(0.16))).mul(step(0.35, age));
  result.assign(mix(result, result.mul(vec3(0.72, 0.68, 0.66)), patched));

  // Rain carries soot down from the roof's edge and from both ends of every sill
  const runs = noise(vec2(along.mul(2.3), up.mul(0.07)).add(house.mul(5))).toVar();
  const fromRoof = smoothstep(7, 0.3, below).mul(smoothstep(0.42, 0.8, runs.x));
  const ends = smoothstep(0.1, 0.02, abs(abs(cell.x.sub(0.5)).sub(0.26)));
  const under = sill.sub(cell.y).mul(bay.y);
  const fromSill = step(0, under).mul(smoothstep(1.5, 0.05, under)).mul(ends.mul(0.7).add(smoothstep(0.35, 0.75, runs.y).mul(step(abs(cell.x.sub(0.5)), 0.3)))).mul(open);
  // Street dirt splashed up on the foot of the house
  const splash = smoothstep(2.6, 0, up.sub(middle.w.mul(1.4))).mul(0.75);
  const grime = clamp(fromRoof.mul(0.75).add(fromSill.mul(0.8)).add(splash).add(smoothstep(0.55, 0.8, broad.z).mul(0.4)), 0, 0.85).mul(dirt);
  result.assign(mix(result, SOOT.add(result.mul(0.18)), clamp(grime, 0, 0.82)));

  // White salt that damp brings out of the stone
  const salt = smoothstep(0.68, 0.86, middle.x.mul(0.6).add(broad.w.mul(0.4))).mul(fine.z).mul(0.5).mul(age);
  result.assign(mix(result, SALT, salt));
  return result;
})();

// Dirt on anything that stands outside. metal: 0..1, how much of it rusts.
const weathered = (base, noise, { metal = 0, amount = 1 } = {}) => Fn(() => {
  const p = positionWorld, side = step(abs(normalWorldGeometry.y), 0.6);
  const flat = vec2(p.x, p.z), upright = vec2(p.x.add(p.z), p.y);
  const place = mix(flat, upright, side).toVar();
  const broad = noise(place.mul(0.6)).toVar(), fine = noise(place.mul(4.3)).toVar();
  const runs = noise(vec2(upright.x.mul(5), upright.y.mul(0.35)));
  const toned = vec3(base).mul(float(1).add(broad.x.sub(0.5).mul(0.5).add(fine.x.sub(0.5).mul(0.3)).mul(amount)));
  const grime = clamp(smoothstep(0.42, 0.85, runs.x).mul(side).mul(0.6).add(smoothstep(0.5, 0.85, broad.y).mul(0.5)), 0, 0.75).mul(amount);
  const dirty = mix(toned, SOOT.add(toned.mul(0.25)), grime);
  const rust = smoothstep(0.56, 0.78, broad.z.mul(0.6).add(fine.y.mul(0.4))).mul(metal);
  return mix(dirty, RUST.mul(fine.z.mul(0.8).add(0.6)), rust);
})();

export { weatheredWall, weathered };
