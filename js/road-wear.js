import { Fn, float, fract, fwidth, max, mix, smoothstep, vec2, vec3 } from 'three/tsl';

const DUST = vec3(0.17, 0.145, 0.11), GRIME = vec3(0.022, 0.02, 0.018);

/**
 * Asphalt with what the street leaves on it: blown-in dust, dark grime and loose grit.
 * base: its colour; place: world xz; px: metres per pixel; noise: vec2 -> vec4.
 */
const dirtyRoad = (base, place, px, noise) => Fn(() => {
  const broad = noise(place.mul(0.052).add(3)).toVar(), middle = noise(place.mul(0.33).add(19)).toVar(), fine = noise(place.mul(2.7)).toVar();
  const dust = smoothstep(0.46, 0.74, broad.x.mul(0.55).add(middle.y.mul(0.45))).mul(fine.x.mul(0.8).add(0.3)).toVar();
  const grime = smoothstep(0.5, 0.74, middle.z.mul(0.6).add(broad.y.mul(0.4))).mul(fine.y.mul(0.7).add(0.4));
  const grit = smoothstep(0.72, 0.84, noise(place.mul(52)).x).mul(smoothstep(0.02, 0.007, px)).mul(dust.mul(0.8).add(0.12));
  const dirty = mix(mix(vec3(base), GRIME, grime.mul(0.5).clamp(0, 0.6)), DUST, dust.mul(0.5).clamp(0, 0.6));
  return mix(dirty, DUST.mul(fine.z.add(0.7)), grit.mul(0.7));
})();

/**
 * Road markings after years of tyres: chipped, in places almost gone, and grey with dirt.
 * noise: vec2 -> 0..1. Gives x: how much paint is left, y: how clean it is.
 */
const wornPaint = (place, noise) => {
  const px = max(fwidth(place.x), fwidth(place.y));
  const near = smoothstep(0.14, 0.03, px);
  const age = smoothstep(0.3, 0.72, noise(place.mul(0.21)).mul(0.6).add(noise(place.mul(0.9).add(7)).mul(0.4)));
  const chips = noise(place.mul(7.3)).mul(0.6).add(noise(place.mul(23)).mul(0.4));
  const limit = mix(0.37, 0.62, age);
  const left = mix(mix(0.82, 0.4, age), smoothstep(limit.sub(0.06), limit.add(0.06), chips).mul(0.86).add(0.06), near);
  return vec2(left, mix(0.82, 0.5, noise(place.mul(1.7).add(31))));
};

export { dirtyRoad, wornPaint };
