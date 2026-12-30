import { Fn, abs, clamp, dot, float, floor, fract, length, max, min, mix, sin, smoothstep, step, vec2, vec3, vec4 } from 'three/tsl';
import { tableNoise } from './tsl-materials.js';

const RUST = vec3(0.2, 0.075, 0.03), PRIMER = vec3(0.42, 0.41, 0.39), PLASTIC = vec3(0.02, 0.021, 0.023);
const dice = (cell) => fract(sin(vec3(dot(cell, vec2(127.1, 311.7)), dot(cell, vec2(269.5, 183.3)), dot(cell, vec2(113.5, 271.9)))).mul(43758.5453));

// Fine, slightly bent scratches, one at most in each cell of `size` metres
const scratches = (at, size, w, share) => {
  const cell = floor(at.div(size)), own = dice(cell).toVar(), more = dice(cell.add(37.7));
  const q = fract(at.div(size)).sub(0.5).sub(more.xy.sub(0.5).mul(0.3)).mul(size);
  const turn = own.y.sub(0.5).mul(1.1), along = q.x.add(q.y.mul(turn)), off = q.y.sub(q.x.mul(turn)).add(along.mul(along).mul(more.z.sub(0.5).mul(1.6 / size)));
  const long = own.z.mul(0.2).add(0.12).mul(size);
  const thick = own.z.mul(0.0012).add(0.0008);
  // Thinner than a pixel, a scratch only gets fainter
  const line = clamp(thick.sub(abs(off)).div(w).add(0.5), 0, 1).mul(min(thick.mul(2).div(w), 1));
  return line.mul(smoothstep(long, long.mul(0.4), abs(along))).mul(step(own.x, share));
};

/**
 * What use did to a car's paint: { color, scuff }. base: its colour; p, n: place and normal on the car (nose to +z);
 * w: size of a pixel (m); seed: 0..1, the car's own; ends: [front, rear] z of its tips; low: height of the sills.
 */
const wornCar = ({ base, p, n, w, seed, ends, low = 0.3 }) => {
  const result = Fn(() => {
    const flat = step(0.7, abs(n.y)), facing = step(0.6, abs(n.z)).mul(flat.oneMinus());
    const at = mix(mix(vec2(p.z, p.y), vec2(p.x, p.y), facing), vec2(p.x, p.z), flat).add(seed.mul(91.7)).add(facing.mul(13.1)).add(step(0, n.x).mul(7.3)).toVar();
    const age = fract(seed.mul(17.31)).toVar(), used = age.mul(0.75).add(0.25);
    const wide = max(w, 0.0004);
    const near = smoothstep(0.02, 0.006, w);

    // Fine lines in the varnish, and here and there one down to the primer
    const fine = scratches(at, 0.31, wide, used.mul(0.5)).mul(0.4).add(scratches(at.add(5.7), 0.83, wide, used.mul(0.42)).mul(0.85)).mul(near).toVar();
    // Scrapes from parking on the corners, drawn out along the car
    const front = smoothstep(0.5, 0.12, float(ends[0]).sub(p.z)), rear = smoothstep(0.5, 0.12, p.z.sub(ends[1]));
    const corner = max(front, rear).mul(smoothstep(0.5, 0.78, abs(p.x))).mul(smoothstep(low + 0.62, low + 0.2, p.y)).mul(flat.oneMinus());
    const drawn = tableNoise(vec2(p.z.add(p.x).mul(3), p.y.mul(46)).add(seed.mul(211))).toVar();
    const patch = tableNoise(vec2(p.z.add(p.x).mul(4.1), p.y.mul(5)).add(seed.mul(57)));
    const scrape = corner.mul(smoothstep(0.52, 0.66, patch.x)).mul(smoothstep(0.42, 0.62, drawn.x)).mul(used).mul(smoothstep(0.03, 0.008, w)).toVar();
    // Chips from flying stones on the nose
    const stone = dice(floor(at.div(0.045))), hit = length(fract(at.div(0.045)).sub(0.5).sub(stone.xy.sub(0.5).mul(0.6))).mul(0.045);
    const chips = smoothstep(wide.add(0.0022), 0.0012, hit).mul(step(stone.z, used.mul(0.16))).mul(smoothstep(1.1, 0.1, float(ends[0]).sub(p.z))).mul(smoothstep(0.008, 0.003, w));

    const light = dot(base, vec3(0.3, 0.59, 0.11));
    const bare = mix(PRIMER, vec3(0.12, 0.12, 0.125), smoothstep(0.35, 0.6, light));
    const tone = tableNoise(at.mul(1.7)).y.sub(0.5).mul(0.1).mul(used).add(1);
    const col = vec3(base).mul(tone).toVar();
    col.assign(mix(col, mix(bare, col, 0.35), fine.mul(0.5)));
    col.assign(mix(col, mix(bare, PLASTIC, step(0.62, drawn.y)), scrape.mul(0.32)));
    col.assign(mix(col, bare, chips.mul(0.65)));
    // The oldest ones rust along the bottom
    const rust = smoothstep(0.78, 0.95, age).mul(smoothstep(low + 0.17, low + 0.02, p.y)).mul(smoothstep(0.5, 0.75, patch.y));
    col.assign(mix(col, RUST.mul(patch.z.add(0.5)), rust.mul(0.8)));
    return vec4(col, max(max(fine.mul(0.5), scrape.mul(0.6)), rust));
  })().toVar();
  return { color: result.xyz, scuff: result.w };
};

// Black plastic with a fine grain, greyer with age and scraped on its edges
const wornPlastic = ({ p, w, seed }) => Fn(() => {
  const age = fract(seed.mul(17.31)), at = vec2(p.x.add(p.z), p.y).add(seed.mul(31));
  const grain = dice(floor(p.xy.add(p.z).mul(700))).x.sub(0.5).mul(smoothstep(0.004, 0.001, w)).mul(0.35).add(1);
  const cloud = tableNoise(at.mul(vec2(5, 11)));
  const faded = mix(vec3(0.018, 0.019, 0.021), vec3(0.085, 0.086, 0.088), age.mul(age).mul(0.8).add(cloud.x.sub(0.5).mul(0.3)).clamp(0, 1));
  const rubbed = smoothstep(0.62, 0.8, cloud.y).mul(smoothstep(0.4, 0.7, tableNoise(at.mul(vec2(3, 60))).x)).mul(age.mul(0.6).add(0.2));
  return mix(faded.mul(grain), vec3(0.2, 0.2, 0.2), rubbed);
})();

/**
 * Years outside: some rust, panels in another matt colour, varnish gone from the bonnet and the roof. { color, dull },
 * dull: 1 where nothing shines any more. amount: 0..1, how bad; prone: 0..1, how easily this place rusts (seams, edges);
 * doors: z of the gaps of a door; low, belt: heights of the sills and of the foot of the windows.
 */
const agedPaint = ({ base, p, n, seed, amount, prone, doors, low, belt }) => {
  const result = Fn(() => {
    const col = vec3(base).toVar(), dull = float(0).toVar();
    const flat = step(0.6, n.y), facing = step(0.6, abs(n.z)).mul(flat.oneMinus()), right = step(0, n.x);
    const at = mix(mix(vec2(p.z, p.y), vec2(p.x, p.y), facing), vec2(p.x, p.z), flat).add(seed.mul(63.1)).add(right.mul(9.7)).add(facing.mul(4.3)).toVar();
    const roll = (k) => fract(seed.mul(k));
    const wide = tableNoise(at.mul(2.3)).toVar(), mid = tableNoise(at.mul(8.1)).toVar(), fine = tableNoise(at.mul(29)).toVar(), grain = tableNoise(at.mul(97)).toVar();

    // A door or a bonnet from another car, filler sanded flat
    const door = step(doors[1], p.z).mul(step(p.z, doors[0])).mul(step(p.y, belt)).mul(step(low + 0.05, p.y)).mul(step(0.5, abs(n.x)));
    const other = mix(vec3(0.045), mix(PRIMER.mul(0.8), vec3(0.13, 0.14, 0.15), step(0.7, roll(41.3))), step(0.4, roll(29.9)));
    const panel = door.mul(mix(step(roll(19.7), 0.35), step(0.75, roll(19.7)), right)).mul(step(0.25, amount));
    const filler = smoothstep(0.82, 0.9, wide.z.add(mid.x.sub(0.5).mul(0.2)).add(fine.x.sub(0.5).mul(0.08))).mul(flat.oneMinus()).mul(step(0.35, roll(11.9))).mul(amount);
    col.assign(mix(col, other, panel));
    col.assign(mix(col, mix(PRIMER.mul(0.75), col, 0.25), filler.mul(0.8)));
    // The sun took the varnish: pale, chalky, in islands with a crisp edge
    const gone = flat.mul(smoothstep(0.5, 0.56, wide.x.add(mid.y.sub(0.5).mul(0.35)).add(fine.y.sub(0.5).mul(0.16)).add(amount.mul(0.08)))).mul(step(0.2, amount));
    col.assign(mix(col, mix(col, vec3(dot(col, vec3(0.33))), 0.35).mul(0.85).add(0.07), gone));
    dull.assign(max(max(panel, filler), gone.mul(0.9)));

    // Rust, only where `prone` says that water stays: small blisters with a brown edge
    const patchy = mid.z.mul(0.4).add(fine.z.mul(0.38)).add(grain.x.mul(0.22)).add(prone.sub(1).mul(0.36)).add(amount.mul(0.04)).toVar();
    const there = smoothstep(0.02, 0.2, amount).mul(step(0.02, prone));
    const stain = smoothstep(0.48, 0.63, patchy).mul(there), rust = smoothstep(0.58, 0.66, patchy).mul(there), core = smoothstep(0.64, 0.76, patchy);
    col.assign(mix(col, col.mul(vec3(0.74, 0.56, 0.42)), stain.mul(0.42)));
    col.assign(mix(col, mix(vec3(0.15, 0.058, 0.022), vec3(0.06, 0.028, 0.017), core).mul(grain.y.mul(0.8).add(0.5)), rust.mul(0.68)));
    return vec4(col, max(dull, max(rust, stain.mul(0.5))));
  })().toVar();
  return { color: result.xyz, dull: result.w };
};

// Rust in the crevices of a wheel: where the rim meets the trim, and round the nuts. at: place on the wheel (m);
// ring: distance from the hub, 1 at the tread
const wheelRust = (color, at, ring, seed, amount) => {
  const crevice = max(smoothstep(0.05, 0, abs(ring.sub(0.6))), smoothstep(0.05, 0, abs(ring.sub(0.16))));
  const spots = tableNoise(at.mul(17).add(seed.mul(41))).z.mul(0.55).add(tableNoise(at.mul(61)).x.mul(0.45));
  return mix(color, RUST.mul(0.8), smoothstep(0.42, 0.6, spots).mul(crevice).mul(amount).mul(0.7));
};

export { wornCar, wornPlastic, agedPaint, wheelRust };
