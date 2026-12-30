// Sound of real vehicle horns, worked out sample by sample.
// Disc: an electric horn. A hammer strikes a steel diaphragm each cycle, which makes a plate ring at a few kHz.
// Trumpet: an air horn. A membrane lets out puffs of air that sharpen as the pressure builds, and the bell rings along.
const TAU = Math.PI * 2;

function randomFrom(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Rings at `hz` for about `q` cycles, with the same loudness at any q
function resonator(rate, hz, q) {
  const w = TAU * Math.min(hz, rate * 0.45) / rate, alpha = Math.sin(w) / (2 * q), a0 = 1 + alpha;
  const b = alpha / a0, a1 = -2 * Math.cos(w) / a0, a2 = (1 - alpha) / a0;
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  return (x) => {
    const y = b * (x - x2) - a1 * y1 - a2 * y2;
    x2 = x1; x1 = x; y2 = y1; y1 = y;
    return y;
  };
}

const hump = (x) => (x > 0 && x < 1 ? 0.5 - 0.5 * Math.cos(TAU * x) : 0);

// { hz, plate: [[Hz, q, level]], strike: s the hammer touches, body, rough }
function disc(rate, random, { hz, plate, strike = 0.00022, body = 0.5, rough = 0.012 }) {
  const rings = plate.map(([at, q, level]) => [resonator(rate, at * (1 + (random() - 0.5) * 0.02), q), level]);
  const late = random() * 0.006;
  let phase = random(), drift = 0, hit = 1;
  return (t, held) => {
    const on = t - late;
    if (on < 0) return 0;
    // The contact finds its rhythm in the first few hundredths of a second
    const power = held < 0 ? Math.exp(held * 70) : 1 - Math.exp(-on * 190);
    drift += (random() - 0.5 - drift) * 0.004;
    const pitch = hz * (1 - 0.05 * Math.exp(-on * 85) + drift * 0.03 + (held < 0 ? held * 0.6 : 0));
    phase += pitch / rate;
    if (phase >= 1) {
      phase -= 1;
      hit = 1 + (random() - 0.5) * rough * 8;
    }
    const knock = held < 0 ? 0 : hump(phase / (strike * pitch)) * hit * power;
    // The diaphragm is pulled in slowly and springs back
    const swing = (Math.sin(TAU * phase) + 0.42 * Math.sin(TAU * phase * 2 + 0.7) + 0.2 * Math.sin(TAU * phase * 3 + 1.9)) * power;
    let ring = 0;
    for (const [sound, level] of rings) ring += sound(knock) * level;
    return swing * body + ring * 5.5 + knock * 0.35;
  };
}

// { hz, bell: [[Hz, q, level]], build: s to full pressure, hiss, sharp: share of a cycle the puff lasts }
function trumpet(rate, random, { hz, bell, build = 0.05, hiss = 0.1, sharp = 0.2 }) {
  const rings = bell.map(([at, q, level]) => [resonator(rate, at, q), level]), air = resonator(rate, 2600, 0.7);
  const late = random() * 0.022;
  let phase = random(), flutter = 0, low = 0;
  return (t, held) => {
    const on = t - late;
    if (on < 0) return 0;
    const pressure = (1 - Math.exp(-on / build * 2.6)) * (held < 0 ? Math.exp(held * 32) : 1);
    flutter += (random() - 0.5 - flutter) * 0.006;
    // Low pressure sounds flat, at the start and as the valve closes
    phase = (phase + hz * (0.93 + 0.07 * pressure + flutter * 0.035) / rate) % 1;
    const width = sharp + (1 - pressure) * 0.4;
    const puff = hump(phase / width) * (1 + flutter * 0.5);
    low += (puff - low) * 0.004;
    const flow = (puff - low) * pressure;
    let sound = flow * 0.5;
    for (const [ring, level] of rings) sound += ring(flow) * level;
    return sound + air((random() * 2 - 1) * (0.35 + puff)) * hiss * (pressure + 0.9 * Math.exp(-on * 38));
  };
}

// { seconds, tail, units: [{ kind, level, ... }], seed, drive } => samples between -1 and 1
function renderHorn(rate, { seconds, tail = 0.09, units, seed = 1, drive = 1 }) {
  const random = randomFrom(seed), sources = units.map((unit) => [(unit.kind === 'disc' ? disc : trumpet)(rate, random, unit), unit.level ?? 1]);
  const samples = new Float32Array(Math.ceil((seconds + tail) * rate));
  let peak = 0, before = 0, high = 0;
  for (let i = 0; i < samples.length; i++) {
    const t = i / rate, held = seconds - t;
    let sum = 0;
    for (const [sound, level] of sources) sum += sound(t, held) * level;
    // Two horns at once are louder than the air around them can follow
    sum = Math.tanh(sum * drive);
    high = 0.985 * (high + sum - before);
    before = sum;
    samples[i] = high * Math.min(1, (samples.length - i) / (rate * 0.02));
    peak = Math.max(peak, Math.abs(samples[i]));
  }
  for (let i = 0; i < samples.length; i++) samples[i] /= peak || 1;
  return samples;
}

export { renderHorn };
