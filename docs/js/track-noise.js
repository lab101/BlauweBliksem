// Smooth noise in 0..1 that comes out the same on every computer
const hash = (x, z, seed) => {
  let h = Math.imul(x, 374761393) ^ Math.imul(z, 668265263) ^ Math.imul(seed, 2147483647 - 1640531535);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h = Math.imul(h ^ (h >>> 16), 2246822519);
  return ((h ^ (h >>> 15)) >>> 0) / 4294967296;
};

function noise(x, z, seed = 0) {
  const i = Math.floor(x), k = Math.floor(z), fx = x - i, fz = z - k, u = fx * fx * (3 - 2 * fx), v = fz * fz * (3 - 2 * fz);
  const a = hash(i, k, seed), b = hash(i + 1, k, seed), c = hash(i, k + 1, seed), d = hash(i + 1, k + 1, seed);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

// Several sizes on top of each other, still 0..1
function layers(x, z, seed = 0, octaves = 4) {
  let sum = 0, part = 0.5, all = 0;
  for (let i = 0; i < octaves; i++) {
    sum += noise(x, z, seed + i * 17) * part;
    all += part;
    part *= 0.5;
    x = x * 2.03 + 11.3;
    z = z * 2.03 + 5.7;
  }
  return sum / all;
}

const smoothstep = (from, to, v) => {
  const t = Math.max(0, Math.min(1, (v - from) / (to - from)));
  return t * t * (3 - 2 * t);
};
const mix = (a, b, t) => a + (b - a) * t;

export { hash, layers, mix, noise, smoothstep };
